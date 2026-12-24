import "server-only";

import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments } from "@/db/schema";
import { manilaDate, startOfManilaMonth } from "@/lib/utils/manila-time";

import type { DashboardScope } from "./dashboard-scope.queries";

/** Each opportunity with a paid reservation: its value and the day its first one was paid. */
const reservedSales = ({
  context,
  dealAccess,
  inOrganizationCurrency,
}: Pick<DashboardScope, "context" | "dealAccess" | "inOrganizationCurrency">) =>
  db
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

/**
 * Sales counted from the paid reservation: each opportunity once, on the day its first
 * reservation payment was made, for this period, the one before and all time.
 */
export async function reservedSalesRows(scope: DashboardScope) {
  const { periodFrom, nextPeriodFrom, previousPeriodFrom } = scope;
  const reserved = reservedSales(scope);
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

/** Sale value by the month its reservation was paid, for the last six months. */
export async function reservedMonthlyRows(scope: DashboardScope) {
  const reserved = reservedSales(scope);
  const month = sql<string>`date_trunc('month', ${reserved.reservedOn}::timestamp)::date`;
  return db
    .select({ month, value: sql<string>`coalesce(sum(${reserved.amount}), 0)` })
    .from(reserved)
    .where(gte(reserved.reservedOn, manilaDate(startOfManilaMonth(scope.now, -5))))
    .groupBy(month)
    .orderBy(asc(month));
}
