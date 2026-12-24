import "server-only";

import { and, asc, eq, gte, isNull, sql, notInArray } from "drizzle-orm";

import { db } from "@/db";
import { dealPaid } from "@/features/billing/lib/deal-payment";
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

/** Sale value by the month its reservation was paid, for the last six months. */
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
    .where(gte(reserved.reservedOn, manilaDate(startOfManilaMonth(scope.now, -5))))
    .groupBy(month)
    .orderBy(asc(month));
}
