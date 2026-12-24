import "server-only";

import { and, count, eq, gte, inArray, isNull, lt, sql, sum, notInArray } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments, users } from "@/db/schema";
import { manilaDate } from "@/lib/utils/manila-time";

import type { SoldCount } from "../lib/sold-count";
import type { DashboardScope } from "./dashboard-scope.queries";

/**
 * Sales (paid reservations, or Won only) and payments collected in the period per team lead (broker or network partner), with
 * their roles, on the opportunities in the viewer's access.
 */
export async function teamRows(
  { context, periodFrom, nextPeriodFrom, dealAccess, inOrganizationCurrency }: DashboardScope,
  soldCount: SoldCount = "all",
) {
  const from = manilaDate(periodFrom);
  const until = manilaDate(nextPeriodFrom);
  const [wonRows, collectedRows] = await Promise.all([
    soldCount === "won"
      ? db
          .select({ userId: deals.brokerUserId, sales: count() })
          .from(deals)
          .where(
            and(
              eq(deals.organizationId, context.organizationId),
              eq(deals.status, "won"),
              gte(deals.actualCloseDate, from),
              lt(deals.actualCloseDate, until),
              isNull(deals.deletedAt),
              // A sale stays a sale when its contact is archived later.
              dealAccess,
              inOrganizationCurrency,
            ),
          )
          .groupBy(deals.brokerUserId)
      : // A sale is an opportunity whose reservation was paid in the period, as on the Leaderboard.
        db
          .select({
            userId: deals.brokerUserId,
            sales: sql<number>`count(distinct ${deals.id})::int`,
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
              gte(payments.paidOn, from),
              lt(payments.paidOn, until),
              isNull(deals.deletedAt),
              dealAccess,
              inOrganizationCurrency,
            ),
          )
          .groupBy(deals.brokerUserId),
    db
      .select({ userId: deals.brokerUserId, collected: sum(payments.amount) })
      .from(payments)
      .innerJoin(bills, eq(bills.id, payments.billId))
      .innerJoin(deals, eq(deals.id, bills.dealId))
      .where(
        and(
          eq(payments.organizationId, context.organizationId),
          isNull(payments.deletedAt),
          gte(payments.paidOn, from),
          lt(payments.paidOn, until),
          isNull(deals.deletedAt),
          // Money received stays received when the contact is archived later.
          dealAccess,
        ),
      )
      .groupBy(deals.brokerUserId),
  ]);
  const ids = [...new Set([...wonRows, ...collectedRows].flatMap((row) => row.userId ?? []))];
  const peopleRows = ids.length
    ? await db
        .select({
          id: users.id,
          // One role per person, so each lead counts in one row: the role paid the most
          // commission (their selling role), else the first by name. Written out in full, as a
          // query on users alone would leave "id" bare inside the subquery.
          role: sql<string | null>`(select "roles"."name" from "user_roles"
            inner join "roles" on "roles"."id" = "user_roles"."role_id"
            where "user_roles"."user_id" = "users"."id"
              and "roles"."organization_id" = ${context.organizationId}
            order by coalesce("roles"."commission_rate", 0) desc, "roles"."name"
            limit 1)`,
        })
        .from(users)
        .where(and(inArray(users.id, ids), eq(users.organizationId, context.organizationId)))
    : [];
  return { wonRows, collectedRows, peopleRows };
}
