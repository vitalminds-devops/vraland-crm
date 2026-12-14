import "server-only";

import { and, asc, count, eq, gte, inArray, isNull, lt, notInArray, sql, sum } from "drizzle-orm";

import { db } from "@/db";
import { bills, deals, payments, pipelineStages, users } from "@/db/schema";
import { billPaid, billTotal } from "@/features/billing/lib/deal-payment";
import { manilaDate, startOfManilaMonth } from "@/lib/utils/manila-time";

import type { DashboardScope } from "./dashboard-scope.queries";

type MonthlyAmount = { month: string; value: string };

/** When an open deal entered its current stage: its latest move there, else when it was opened. */
const enteredLeads = sql<Date>`coalesce(
  (select max(h."changed_at") from "deal_stage_history" h
   where h."deal_id" = "deals"."id" and h."to_stage_id" = "deals"."stage_id"),
  "deals"."created_at"
)`;

/** Payments, won and lost opportunities, the pipeline and the forecast. */
export async function salesRows({
  context,
  now,
  monthStart,
  periodFrom,
  nextPeriodFrom,
  previousPeriodFrom,
  dealAccess,
  dealScope,
  inOrganizationCurrency,
  monthExpression,
  forecastMonthExpression,
}: DashboardScope) {
  const [
    collectedRows,
    closedSalesRows,
    forecastRows,
    stageRows,
    leadRows,
    collectedAllRows,
    expectedRows,
    closedRows,
  ] = await Promise.all([
    db
      .select({
        count: count(),
        value: sum(payments.amount),
      })
      .from(payments)
      .innerJoin(bills, eq(bills.id, payments.billId))
      .innerJoin(deals, eq(deals.id, bills.dealId))
      .where(
        and(
          eq(payments.organizationId, context.organizationId),
          isNull(payments.deletedAt),
          gte(payments.paidOn, manilaDate(periodFrom)),
          lt(payments.paidOn, manilaDate(nextPeriodFrom)),
          isNull(deals.deletedAt),
          dealScope,
        ),
      ),
    db
      .select({ month: monthExpression, value: sum(deals.amount) })
      .from(deals)
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          eq(deals.status, "won"),
          gte(deals.actualCloseDate, manilaDate(startOfManilaMonth(now, -5))),
          isNull(deals.deletedAt),
          dealScope,
          inOrganizationCurrency,
        ),
      )
      .groupBy(monthExpression)
      .orderBy(asc(monthExpression)) as Promise<MonthlyAmount[]>,
    db
      .select({
        month: forecastMonthExpression,
        value: sql<string>`coalesce(sum(${deals.amount} * (${deals.probability} / 100.0)), 0)`,
      })
      .from(deals)
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          eq(deals.status, "open"),
          gte(deals.expectedCloseDate, manilaDate(monthStart)),
          lt(deals.expectedCloseDate, manilaDate(startOfManilaMonth(now, 6))),
          isNull(deals.deletedAt),
          dealScope,
          inOrganizationCurrency,
        ),
      )
      .groupBy(forecastMonthExpression)
      .orderBy(asc(forecastMonthExpression)) as Promise<MonthlyAmount[]>,
    db
      .select({
        name: pipelineStages.name,
        value: count(deals.id),
        closed: sql<boolean>`(${pipelineStages.isWonStage} or ${pipelineStages.isLostStage})`,
      })
      .from(pipelineStages)
      .leftJoin(
        deals,
        and(
          eq(deals.stageId, pipelineStages.id),
          eq(deals.organizationId, context.organizationId),
          isNull(deals.deletedAt),
          dealScope,
        ),
      )
      .where(
        and(
          eq(pipelineStages.organizationId, context.organizationId),
          eq(pipelineStages.isActive, true),
        ),
      )
      .groupBy(pipelineStages.id)
      .orderBy(asc(pipelineStages.position)),
    // Every open lead, soonest to expire first. Entered Leads = its latest move into the stage,
    // else when it was opened there: the same clock the expiry job uses.
    db
      .select({
        id: deals.id,
        title: deals.title,
        agentFirstName: users.firstName,
        agentLastName: users.lastName,
        enteredLeads: enteredLeads.mapWith((value: string | Date) => new Date(value)),
        // Every open lead in access, though only the soonest are loaded.
        total: sql<number>`(count(*) over ())::int`,
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
      .leftJoin(users, eq(users.id, deals.agentUserId))
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          eq(pipelineStages.slug, "leads"),
          eq(deals.status, "open"),
          isNull(deals.deletedAt),
          dealScope,
        ),
      )
      .orderBy(enteredLeads)
      .limit(100),
    // Everything collected, all time, on the opportunities in the viewer's access.
    db
      .select({ count: count(), value: sum(payments.amount) })
      .from(payments)
      .innerJoin(bills, eq(bills.id, payments.billId))
      .innerJoin(deals, eq(deals.id, bills.dealId))
      .where(
        and(
          eq(payments.organizationId, context.organizationId),
          isNull(payments.deletedAt),
          isNull(deals.deletedAt),
          dealScope,
        ),
      ),
    // What all their bills add up to, all time: what is expected to be collected. Lost and
    // cancelled opportunities take no more payments, so their bills are left out.
    db
      .select({
        value: sql<string>`coalesce(sum(${billTotal}), 0)`,
        // Paid so far on those same bills, so what is left is expected less paid.
        paid: sql<string>`coalesce(sum(${billPaid()}), 0)`,
      })
      .from(bills)
      .innerJoin(deals, eq(deals.id, bills.dealId))
      .where(
        and(
          eq(bills.organizationId, context.organizationId),
          notInArray(deals.status, ["lost", "cancelled"]),
          isNull(deals.deletedAt),
          dealScope,
        ),
      ),
    // Won and lost this period, the one before and all time, for the Pipeline panel's Closed switch.
    db
      .select({
        wonMonth: sql<number>`count(*) filter (where ${deals.status} = 'won' and ${deals.actualCloseDate} >= ${manilaDate(periodFrom)})::int`,
        lostMonth: sql<number>`count(*) filter (where ${deals.status} = 'lost' and ${deals.actualCloseDate} >= ${manilaDate(periodFrom)})::int`,
        valueMonth: sql<string>`coalesce(sum(${deals.amount}) filter (where ${deals.status} = 'won' and ${deals.actualCloseDate} >= ${manilaDate(periodFrom)}), 0)`,
        wonLast: sql<number>`count(*) filter (where ${deals.status} = 'won' and ${deals.actualCloseDate} >= ${manilaDate(previousPeriodFrom)} and ${deals.actualCloseDate} < ${manilaDate(periodFrom)})::int`,
        lostLast: sql<number>`count(*) filter (where ${deals.status} = 'lost' and ${deals.actualCloseDate} >= ${manilaDate(previousPeriodFrom)} and ${deals.actualCloseDate} < ${manilaDate(periodFrom)})::int`,
        valueLast: sql<string>`coalesce(sum(${deals.amount}) filter (where ${deals.status} = 'won' and ${deals.actualCloseDate} >= ${manilaDate(previousPeriodFrom)} and ${deals.actualCloseDate} < ${manilaDate(periodFrom)}), 0)`,
        wonAll: sql<number>`count(*) filter (where ${deals.status} = 'won')::int`,
        lostAll: sql<number>`count(*) filter (where ${deals.status} = 'lost')::int`,
        valueAll: sql<string>`coalesce(sum(${deals.amount}) filter (where ${deals.status} = 'won'), 0)`,
      })
      .from(deals)
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          inArray(deals.status, ["won", "lost"]),
          isNull(deals.deletedAt),
          dealAccess,
          inOrganizationCurrency,
        ),
      ),
  ]);
  return {
    collectedRows,
    closedSalesRows,
    forecastRows,
    stageRows,
    leadRows,
    collectedAllRows,
    expectedRows,
    closedRows,
  };
}
