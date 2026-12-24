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
import { computeDealsCommissions } from "@/features/deals/lib/record-commissions";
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

  // By default the sales reserved in the period but not won yet count too, at what today's rates
  // would pay: worked out, not recorded until Won.
  const expected = filters.sold
    ? []
    : await reservedShares(
        filters,
        context,
        organizationWide,
        COMMISSION_REPORT_LIMIT - rows.length,
      );
  const all = [
    ...rows.map((row) => ({ ...row, reserved: false })),
    ...expected.map((row) => ({ ...row, reserved: true })),
  ];
  const dealIds = [...new Set(all.map((row) => row.dealId))];
  const progressOf = await buyerProgress(context.organizationId, dealIds);

  const records = all.map((row) => {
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
  return { people: [...people.values()], total: all.length };
}

/**
 * The commission shares on sales whose reservation was first paid in the period and that are not
 * won yet, at today's rates, shaped like recorded rows. `wonOn` holds the reservation day.
 */
async function reservedShares(
  filters: ReportFilters,
  context: Awaited<ReturnType<typeof reportContext>>["context"],
  organizationWide: boolean,
  limit: number,
) {
  if (limit <= 0) return [];
  const reservedOn = sql<string>`(select min(p."paid_on") from "payments" p
    inner join "bills" b on b."id" = p."bill_id"
    where b."deal_id" = "deals"."id" and p."deleted_at" is null
      and p."classification" = 'reservation')`;
  const open = await db
    .select({
      id: deals.id,
      dealCode: deals.dealCode,
      title: deals.title,
      amount: deals.amount,
      agentUserId: deals.agentUserId,
      brokerUserId: deals.brokerUserId,
      reservedOn,
      units: sql<
        string | null
      >`(select string_agg(u.code, ', ' order by u.code) from units u where u.id = any("deals"."unit_ids"))`,
    })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        eq(deals.status, "open"),
        isNull(deals.deletedAt),
        gte(reservedOn, filters.from),
        lt(reservedOn, format(addDays(parseISO(filters.to), 1), "yyyy-MM-dd")),
        organizationWide ? undefined : dealScopeCondition(context),
        filters.development
          ? sql`("deals"."development_id" = ${filters.development} or exists (select 1 from properties p where p.id = "deals"."property_id" and p.development_id = ${filters.development}))`
          : undefined,
      ),
    )
    .limit(limit);
  if (!open.length) return [];
  const shares = await computeDealsCommissions(
    db,
    context.organizationId,
    open.map((deal) => ({
      dealId: deal.id,
      amount: deal.amount,
      sellerUserId: deal.agentUserId,
      brokerUserId: deal.brokerUserId,
    })),
  );
  const userIds = [...new Set([...shares.values()].flat().map((share) => share.userId))];
  if (!userIds.length) return [];
  // Names, and only the people the viewer may see, as on recorded rows.
  const people = await db
    .select({
      id: users.id,
      name: sql<string>`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
    })
    .from(users)
    .where(
      and(
        inArray(users.id, userIds),
        organizationWide ? undefined : scopedAgentCondition(context),
        filters.agent ? eq(users.id, filters.agent) : undefined,
      ),
    );
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return open.flatMap((deal) =>
    (shares.get(deal.id) ?? [])
      .filter((share) => nameOf.has(share.userId))
      .map((share) => ({
        userId: share.userId,
        name: nameOf.get(share.userId)!,
        roleName: share.roleName,
        rate: share.rate,
        base: share.baseAmount,
        amount: share.amount,
        incentive: share.incentive,
        dealId: deal.id,
        dealCode: deal.dealCode,
        title: deal.title,
        units: deal.units,
        wonOn: deal.reservedOn,
      })),
  );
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
