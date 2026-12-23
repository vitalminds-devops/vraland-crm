import "server-only";

import { addDays, format, parseISO } from "date-fns";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  billItems,
  billScheduleRows,
  bills,
  dealCommissions,
  deals,
  payments,
  users,
} from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { dealScopeCondition, scopedAgentCondition } from "@/lib/permissions/scope";
import { combinedProgress, commissionRelease, scheduleProgress } from "../lib/commission-release";
import type { ReportFilters } from "../schemas/report-filter.schema";
import { reportContext } from "./report.queries";

// shortcut: 10,000 commission rows per period; page through them if a period ever holds more.
export const COMMISSION_REPORT_LIMIT = 10_000;

/**
 * Each person's commission on the sales won in the period, one record per sale, with what has been
 * released so far as the buyer pays. Someone without organization-wide access sees their own
 * scope: sales they may see, and on them only the shares of people they may see.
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
        // Only the shares of people they may see: an agent their own, a team lead their team's,
        // never a team lead's share on the agent's sale.
        organizationWide ? undefined : scopedAgentCondition(context),
        filters.agent ? eq(dealCommissions.userId, filters.agent) : undefined,
        filters.development
          ? sql`(${deals.developmentId} = ${filters.development} or exists (select 1 from properties p where p.id = ${deals.propertyId} and p.development_id = ${filters.development}))`
          : undefined,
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
 * How far each buyer has paid, by opportunity: per unit line (parking and House improvement earn no
 * commission), its own schedule against its own payments; a sale with several units by the unit
 * that is furthest behind. A bill whose schedule isn't split by line is read whole.
 */
export async function buyerProgress(organizationId: string, dealIds: readonly string[]) {
  const billRows = dealIds.length
    ? await db
        .select({ id: bills.id, dealId: bills.dealId })
        .from(bills)
        .where(and(eq(bills.organizationId, organizationId), inArray(bills.dealId, dealIds)))
    : [];
  const billIds = billRows.map((bill) => bill.id);
  const [unitLines, scheduleRows, paidRows] = billIds.length
    ? await Promise.all([
        db
          .select({ id: billItems.id, billId: billItems.billId })
          .from(billItems)
          .where(
            and(
              inArray(billItems.billId, billIds),
              isNotNull(billItems.unitId),
              isNull(billItems.parkingSlotId),
              eq(billItems.houseImprovement, false),
            ),
          ),
        db
          .select({
            billId: billScheduleRows.billId,
            billItemId: billScheduleRows.billItemId,
            label: billScheduleRows.label,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(inArray(billScheduleRows.billId, billIds))
          .orderBy(asc(billScheduleRows.billId), asc(billScheduleRows.position)),
        db
          .select({
            billId: payments.billId,
            billItemId: payments.billItemId,
            paid: sql<string>`coalesce(sum(${payments.amount}), 0)`,
          })
          .from(payments)
          .where(and(inArray(payments.billId, billIds), isNull(payments.deletedAt)))
          .groupBy(payments.billId, payments.billItemId),
      ])
    : [[], [], []];
  const scheduleOf = Map.groupBy(scheduleRows, (row) => row.billItemId ?? `bill:${row.billId}`);
  const paidOf = new Map<string, number>();
  for (const row of paidRows) {
    for (const key of [row.billItemId ?? "", `bill:${row.billId}`])
      paidOf.set(key, (paidOf.get(key) ?? 0) + Number(row.paid));
  }
  const linesOf = Map.groupBy(unitLines, (line) => line.billId);
  return new Map(
    billRows.map((bill) => {
      const lines = (linesOf.get(bill.id) ?? []).filter((line) => scheduleOf.has(line.id));
      const progress = lines.length
        ? combinedProgress(
            lines.map((line) =>
              scheduleProgress(scheduleOf.get(line.id) ?? [], paidOf.get(line.id) ?? 0),
            ),
          )
        : scheduleProgress(
            scheduleOf.get(`bill:${bill.id}`) ?? [],
            paidOf.get(`bill:${bill.id}`) ?? 0,
          );
      return [bill.dealId, progress];
    }),
  );
}
