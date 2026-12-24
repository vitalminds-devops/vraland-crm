import "server-only";

import { and, asc, eq, isNull, notInArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { dealPaid, dealSaleValue } from "@/features/billing/lib/deal-payment";
import { bills, deals, payments } from "@/db/schema";

import type { DashboardScope } from "./dashboard-scope.queries";

/** Each opportunity with a paid reservation: its value and the day its first one was paid. */
const reservedSales = ({
  context,
  dealAccess,
  inOrganizationCurrency,
}: Pick<DashboardScope, "context" | "dealAccess" | "inOrganizationCurrency">) =>
  db
    .select({
      amount: sql<string>`${dealSaleValue}`.as("amount"),
      paid: sql<string>`${dealPaid}`.as("paid"),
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
        // A reservation that fell through (lost or cancelled) is no sale.
        notInArray(deals.status, ["lost", "cancelled"]),
        isNull(deals.deletedAt),
        dealAccess,
        inOrganizationCurrency,
      ),
    )
    .groupBy(deals.id)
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
