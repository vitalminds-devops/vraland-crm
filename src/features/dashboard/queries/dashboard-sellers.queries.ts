import "server-only";

import { and, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments, users } from "@/db/schema";
import { billTotal } from "@/features/billing/lib/deal-payment";
import { manilaDate } from "@/lib/utils/manila-time";

import type { DashboardScope } from "./dashboard-scope.queries";

/**
 * Each person's sales in the period, by the opportunity's agent, within the viewer's access: won
 * (moved to Won in the period), reserved (reservation first paid in the period, not yet won), what
 * their bills total, and what was collected on their opportunities.
 */
export async function sellerRows({
  context,
  periodFrom,
  nextPeriodFrom,
  dealAccess,
}: DashboardScope) {
  const from = manilaDate(periodFrom);
  const until = manilaDate(nextPeriodFrom);
  // Written with table names: the first reservation payment on the opportunity's bills.
  const reservedOn = sql`(select min(p."paid_on") from "payments" p
    inner join "bills" b on b."id" = p."bill_id"
    where b."deal_id" = "deals"."id" and p."deleted_at" is null
      and p."classification" = 'reservation')`;
  const won = sql`(${deals.status} = 'won' and ${deals.actualCloseDate} >= ${from} and ${deals.actualCloseDate} < ${until})`;
  const reserved = sql`(${deals.status} = 'open' and ${reservedOn} >= ${from} and ${reservedOn} < ${until})`;
  const [saleRows, collectedRows] = await Promise.all([
    db
      .select({
        userId: deals.agentUserId,
        won: sql<number>`(count(distinct ${deals.id}) filter (where ${won}))::int`,
        reserved: sql<number>`(count(distinct ${deals.id}) filter (where ${reserved}))::int`,
        expected: sql<string>`coalesce(sum(${billTotal}), 0)`,
      })
      .from(deals)
      .leftJoin(bills, eq(bills.dealId, deals.id))
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          isNull(deals.deletedAt),
          or(won, reserved),
          // A sale stays a sale when the contact is archived later.
          dealAccess,
        ),
      )
      .groupBy(deals.agentUserId),
    db
      .select({
        userId: deals.agentUserId,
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
          gte(payments.paidOn, from),
          lt(payments.paidOn, until),
          // Money received stays received when the contact is archived later.
          dealAccess,
        ),
      )
      .groupBy(deals.agentUserId),
  ]);
  const ids = [...new Set([...saleRows, ...collectedRows].flatMap((row) => row.userId ?? []))];
  const names = ids.length
    ? await db
        .select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
        .from(users)
        .where(and(inArray(users.id, ids), eq(users.organizationId, context.organizationId)))
    : [];
  return { saleRows, collectedRows, names };
}
