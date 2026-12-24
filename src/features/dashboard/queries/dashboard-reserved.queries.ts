import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments } from "@/db/schema";
import { manilaDate } from "@/lib/utils/manila-time";

import type { DashboardScope } from "./dashboard-scope.queries";

/**
 * Sales counted from the paid reservation: each opportunity once, on the day its first
 * reservation payment was made, for this period, the one before and all time.
 */
export async function reservedSalesRows({
  context,
  periodFrom,
  nextPeriodFrom,
  previousPeriodFrom,
  dealAccess,
  inOrganizationCurrency,
}: DashboardScope) {
  const reserved = db
    .select({
      amount: deals.amount,
      reservedOn: sql<string>`min(${payments.paidOn})`.as("reserved_on"),
    })
    .from(payments)
    .innerJoin(bills, eq(bills.id, payments.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .where(
      and(
        eq(payments.organizationId, context.organizationId),
        isNull(payments.deletedAt),
        eq(payments.classification, "reservation"),
        isNull(deals.deletedAt),
        dealAccess,
        inOrganizationCurrency,
      ),
    )
    .groupBy(deals.id)
    .as("reserved");
  const between = (from: Date, to: Date) =>
    sql`${reserved.reservedOn} >= ${manilaDate(from)} and ${reserved.reservedOn} < ${manilaDate(to)}`;
  const thisPeriod = between(periodFrom, nextPeriodFrom);
  const lastPeriod = between(previousPeriodFrom, periodFrom);
  const [row] = await db
    .select({
      wonMonth: sql<number>`(count(*) filter (where ${thisPeriod}))::int`,
      valueMonth: sql<string>`coalesce(sum(${reserved.amount}) filter (where ${thisPeriod}), 0)`,
      wonLast: sql<number>`(count(*) filter (where ${lastPeriod}))::int`,
      valueLast: sql<string>`coalesce(sum(${reserved.amount}) filter (where ${lastPeriod}), 0)`,
      wonAll: sql<number>`count(*)::int`,
      valueAll: sql<string>`coalesce(sum(${reserved.amount}), 0)`,
    })
    .from(reserved);
  return row;
}
