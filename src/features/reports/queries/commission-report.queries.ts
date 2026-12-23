import "server-only";

import { addDays, format, parseISO } from "date-fns";
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  billScheduleRows,
  bills,
  dealCommissions,
  deals,
  payments,
  users,
} from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { scheduleStatuses } from "@/features/billing/lib/payment-schedule";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { manilaDate } from "@/lib/utils/manila-time";
import { commissionRelease } from "../lib/commission-release";
import type { ReportFilters } from "../schemas/report-filter.schema";
import { reportContext } from "./report.queries";

// shortcut: 10,000 commission rows per period; page through them if a period ever holds more.
export const COMMISSION_REPORT_LIMIT = 10_000;

/**
 * Each person's commission on the sales won in the period, one record per sale, with what has been
 * released so far as the buyer pays. Someone without organization-wide access sees their own scope.
 */
export async function getCommissionReport(filters: ReportFilters) {
  const { context, organizationWide } = await reportContext();
  const rows = await db
    .select({
      userId: dealCommissions.userId,
      name: sql<string>`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
      roleName: dealCommissions.roleName,
      rate: dealCommissions.rate,
      base: dealCommissions.baseAmount,
      amount: dealCommissions.amount,
      incentive: dealCommissions.incentive,
      dealId: deals.id,
      dealCode: deals.dealCode,
      title: deals.title,
      // The units sold, by their identifiers (parking is not commissioned).
      units: sql<
        string | null
      >`(select string_agg(u.code, ', ' order by u.code) from units u where u.id = any(${deals.unitIds}))`,
      wonOn: deals.actualCloseDate,
    })
    .from(dealCommissions)
    .innerJoin(deals, eq(deals.id, dealCommissions.dealId))
    .innerJoin(users, eq(users.id, dealCommissions.userId))
    .where(
      and(
        eq(dealCommissions.organizationId, context.organizationId),
        eq(deals.status, "won"),
        isNull(deals.deletedAt),
        gte(deals.actualCloseDate, filters.from),
        lt(deals.actualCloseDate, format(addDays(parseISO(filters.to), 1), "yyyy-MM-dd")),
        organizationWide ? undefined : dealScopeCondition(context),
        filters.agent ? eq(dealCommissions.userId, filters.agent) : undefined,
      ),
    )
    .orderBy(asc(users.firstName), asc(users.lastName), asc(deals.actualCloseDate))
    .limit(COMMISSION_REPORT_LIMIT);

  const dealIds = [...new Set(rows.map((row) => row.dealId))];
  const progressOf = await buyerProgress(context.organizationId, dealIds);

  const records = rows.map((row) => {
    const incentive = Number(row.incentive);
    const commission = Number(row.amount) - incentive;
    const progress = progressOf.get(row.dealId) ?? { monthsPaid: 0, fullyPaid: false };
    return {
      ...row,
      rate: Number(row.rate),
      base: Number(row.base),
      commission,
      incentive,
      ...commissionRelease({ commission, incentive, ...progress }),
    };
  });
  const people = new Map<string, { userId: string; name: string; records: typeof records }>();
  for (const record of records) {
    const person = people.get(record.userId) ?? {
      userId: record.userId,
      name: record.name,
      records: [],
    };
    person.records.push(record);
    people.set(record.userId, person);
  }
  return { people: [...people.values()], total: rows.length };
}

export type CommissionReport = Awaited<ReturnType<typeof getCommissionReport>>;

/** The latest Recalculate runs: who, when, which win dates, why, and each sale's before and after. */
export async function listCommissionRecalculations() {
  const context = await requirePermission("settings.commissions");
  const rows = await db
    .select({
      id: auditLogs.id,
      at: auditLogs.occurredAt,
      values: auditLogs.newValues,
      by: sql<
        string | null
      >`nullif(trim(concat_ws(' ', ${users.firstName}, ${users.lastName})), '')`,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(
        eq(auditLogs.organizationId, context.organizationId),
        eq(auditLogs.entityType, "commission_recalculation"),
      ),
    )
    .orderBy(desc(auditLogs.occurredAt))
    .limit(20);
  return rows.map((row) => {
    const values = (row.values ?? {}) as {
      from?: string;
      to?: string;
      sales?: number;
      reason?: string;
      change?: number;
      deals?: { dealId: string; dealCode: string; before: number; after: number }[];
    };
    return {
      id: row.id,
      at: row.at,
      by: row.by ?? "System",
      from: values.from ?? "",
      to: values.to ?? "",
      sales: Number(values.sales ?? 0),
      reason: values.reason ?? null,
      change: Number(values.change ?? 0),
      deals: values.deals ?? [],
    };
  });
}

/**
 * How far each buyer has paid, by opportunity: the monthly payments fully paid on their bill's
 * schedule, and whether all of it is paid. Opportunities without a bill are left out.
 */
export async function buyerProgress(organizationId: string, dealIds: readonly string[]) {
  const billRows = dealIds.length
    ? await db
        .select({ id: bills.id, dealId: bills.dealId })
        .from(bills)
        .where(and(eq(bills.organizationId, organizationId), inArray(bills.dealId, dealIds)))
    : [];
  const billIds = billRows.map((bill) => bill.id);
  const [scheduleRows, paidRows] = billIds.length
    ? await Promise.all([
        db
          .select({
            billId: billScheduleRows.billId,
            label: billScheduleRows.label,
            dueOn: billScheduleRows.dueOn,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(inArray(billScheduleRows.billId, billIds))
          .orderBy(asc(billScheduleRows.billId), asc(billScheduleRows.position)),
        db
          .select({
            billId: payments.billId,
            paid: sql<string>`coalesce(sum(${payments.amount}), 0)`,
          })
          .from(payments)
          .where(and(inArray(payments.billId, billIds), isNull(payments.deletedAt)))
          .groupBy(payments.billId),
      ])
    : [[], []];
  const today = manilaDate();
  const progressOf = new Map(
    billRows.map((bill) => {
      // shortcut: a bill with several units is read as one schedule in position order; split it
      // per unit if their payments ever need tracking apart.
      const schedule = scheduleRows.filter((row) => row.billId === bill.id);
      const paid = paidRows.find((row) => row.billId === bill.id)?.paid ?? "0";
      const statuses = scheduleStatuses(schedule, paid, today);
      return [
        bill.dealId,
        {
          monthsPaid: schedule.filter(
            (row, index) =>
              row.label !== "Reservation" && row.label !== "Balance" && statuses[index] === "paid",
          ).length,
          fullyPaid: schedule.length > 0 && statuses.every((status) => status === "paid"),
        },
      ];
    }),
  );
  return progressOf;
}
