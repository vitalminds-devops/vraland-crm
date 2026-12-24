import "server-only";

import { and, asc, eq, isNull, notInArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { dealPaid, dealSaleValue, dealSoldOn } from "@/features/billing/lib/deal-payment";
import { deals } from "@/db/schema";

import type { DashboardScope } from "./dashboard-scope.queries";

/** Each sale (not lost or cancelled): its value, what is paid, and the day it counts from. */
const reservedSales = ({
  context,
  dealAccess,
  inOrganizationCurrency,
}: Pick<DashboardScope, "context" | "dealAccess" | "inOrganizationCurrency">) =>
  db
    .select({
      amount: sql<string>`${dealSaleValue}`.as("amount"),
      paid: sql<string>`${dealPaid}`.as("paid"),
      reservedOn: sql<string | null>`${dealSoldOn}`.as("reserved_on"),
    })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        // A sale that fell through (lost or cancelled) is no sale.
        notInArray(deals.status, ["lost", "cancelled"]),
        isNull(deals.deletedAt),
        sql`${dealSoldOn} is not null`,
        dealAccess,
        inOrganizationCurrency,
      ),
    )
    .as("reserved");

/** Sale value by the month its reservation was paid, every month. */
export async function reservedMonthlyRows(scope: DashboardScope) {
  const reserved = reservedSales(scope);
  const month = sql<string>`date_trunc('month', ${reserved.reservedOn}::timestamp)::date`;
  return db
    .select({
      month,
      value: sql<string>`coalesce(sum(${reserved.amount}), 0)`,
      paid: sql<string>`coalesce(sum(${reserved.paid}), 0)`,
    })
    .from(reserved)
    .groupBy(month)
    .orderBy(asc(month));
}
