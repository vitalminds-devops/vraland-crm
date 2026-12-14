import "server-only";

import { and, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments, users } from "@/db/schema";
import { manilaDate } from "@/lib/utils/manila-time";

import type { DashboardScope } from "./dashboard-scope.queries";

/**
 * Each person's sales in the period (opportunities whose reservation was paid) and what was
 * collected on their opportunities, by the opportunity's agent, within the viewer's access.
 */
export async function sellerRows({
  context,
  periodFrom,
  nextPeriodFrom,
  dealAccess,
}: DashboardScope) {
  const rows = await db
    .select({
      userId: deals.agentUserId,
      sales: sql<number>`(count(distinct ${deals.id}) filter (where ${payments.classification} = 'reservation'))::int`,
      collected: sql<string>`coalesce(sum(${payments.amount}), 0)`,
    })
    .from(payments)
    .innerJoin(bills, eq(bills.id, payments.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .where(
      and(
        eq(payments.organizationId, context.organizationId),
        isNull(payments.deletedAt),
        isNull(deals.deletedAt),
        gte(payments.paidOn, manilaDate(periodFrom)),
        lt(payments.paidOn, manilaDate(nextPeriodFrom)),
        // Money received stays received when the contact is archived later.
        dealAccess,
      ),
    )
    .groupBy(deals.agentUserId);
  const ids = rows.flatMap((row) => row.userId ?? []);
  const names = ids.length
    ? await db
        .select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
        .from(users)
        .where(and(inArray(users.id, ids), eq(users.organizationId, context.organizationId)))
    : [];
  return { rows, names };
}
