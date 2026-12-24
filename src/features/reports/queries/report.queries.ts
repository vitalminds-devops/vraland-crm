import "server-only";

import { addDays, addMonths, format, parseISO, startOfMonth } from "date-fns";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  notExists,
  notInArray,
  or,
  sql,
  sum,
} from "drizzle-orm";

import { db } from "@/db";
import { dealReservedOn, dealSaleValue } from "@/features/billing/lib/deal-payment";
import { activeLead } from "@/features/contacts/lib/contact-stage-sql";
import {
  activities,
  contacts,
  deals,
  developments,
  organizations,
  pipelineStages,
  properties,
  roles,
  userRoles,
  users,
  units,
  unitTypes,
  payments,
  bills,
  dealCommissions,
} from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { superAdministratorRoleSlug } from "@/lib/permissions/catalog";
import {
  hasOrganizationWideAccess,
  hasPermission,
  type AuthorizationContext,
} from "@/lib/permissions/policy";
import { grantedPropertyCondition } from "@/lib/permissions/property-access";
import {
  dataScopeCondition,
  scopedAgentCondition,
  contactScopeCondition,
  dealScopeCondition,
} from "@/lib/permissions/scope";
import { manilaDate, manilaMidnight } from "@/lib/utils/manila-time";
import { leadNotArchived } from "@/features/deals/lib/lead-not-archived";
import { arimaForecast, monthlySalesHistory } from "../lib/arima-forecast";
import { safeRate } from "../lib/report-metrics";
import type { ReportFilters } from "../schemas/report-filter.schema";

const number = (value: string | number | null | undefined) => Number(value ?? 0);
const endExclusive = (date: string) => format(addDays(parseISO(date), 1), "yyyy-MM-dd");

export async function reportContext() {
  const context = await requirePermission("reports.view");
  const [organization] = await db
    .select({ currency: organizations.currency })
    .from(organizations)
    .where(eq(organizations.id, context.organizationId))
    .limit(1);
  return {
    context,
    currency: organization?.currency ?? "PHP",
    organizationWide: hasOrganizationWideAccess(context),
  };
}

function excludeSuperAdministrators() {
  return notExists(
    db
      .select({ userId: userRoles.userId })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(and(eq(userRoles.userId, users.id), eq(roles.slug, superAdministratorRoleSlug))),
  );
}

export async function getReportOptions() {
  const { context, organizationWide } = await reportContext();
  const userScope = organizationWide ? undefined : scopedAgentCondition(context);
  const [agentRows, developmentRows, propertyTypeRows] = await Promise.all([
    db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        current: sql<boolean>`${users.status} = 'active' and ${users.deletedAt} is null`,
      })
      .from(users)
      .where(
        and(
          eq(users.organizationId, context.organizationId),
          // Departed agents with deals stay pickable: the agent report still lists them.
          sql`((${users.status} = 'active' and ${users.deletedAt} is null) or exists (select 1 from "deals" d where d."primary_agent_user_id" = ${users.id} and d."deleted_at" is null))`,
          excludeSuperAdministrators(),
          userScope,
        ),
      )
      .orderBy(asc(users.firstName), asc(users.lastName)),
    db
      .select({ id: developments.id, name: developments.name })
      .from(developments)
      .where(
        and(
          eq(developments.organizationId, context.organizationId),
          isNull(developments.archivedAt),
        ),
      )
      .orderBy(asc(developments.name)),
    db
      .selectDistinct({ value: properties.propertyType })
      .from(properties)
      .where(
        and(
          eq(properties.organizationId, context.organizationId),
          isNull(properties.deletedAt),
          organizationWide
            ? undefined
            : dataScopeCondition(context, {
                organizationId: properties.organizationId,
              }),
          grantedPropertyCondition(context, { propertyId: properties.id }),
        ),
      )
      .orderBy(asc(properties.propertyType)),
  ]);
  return {
    agents: agentRows.map((row) => ({
      id: row.id,
      name: `${row.firstName} ${row.lastName}${row.current ? "" : " (inactive)"}`,
    })),
    developments: developmentRows,
    propertyTypes: propertyTypeRows.map((row) => row.value),
  };
}

/**
 * A deal belongs to a development through its own field, or through the building of its units:
 * one rule for every report, so a deal with no unit yet still counts.
 */
const dealInDevelopment = (developmentId: string) =>
  sql`(${deals.developmentId} = ${developmentId} or exists (select 1 from properties p where p.id = ${deals.propertyId} and p.development_id = ${developmentId}))`;

const dealScopeFor = (context: AuthorizationContext) => dealScopeCondition(context);

/**
 * A sale's date: the day its first reservation was paid (else its win), or with Won only its win
 * alone. Written with table names: drizzle leaves them out of single-table selects.
 */
/** Which opportunities count as sold: Won only, or any not lost or cancelled (a fallen-through reservation is no sale). */
const soldStatus = (filters: Pick<ReportFilters, "sold">) =>
  filters.sold ? eq(deals.status, "won") : notInArray(deals.status, ["lost", "cancelled"]);

const saleDateFor = (filters: Pick<ReportFilters, "sold">) =>
  filters.sold
    ? sql<string | null>`${deals.actualCloseDate}`
    : sql<string | null>`coalesce((select min(p."paid_on") from "payments" p
        inner join "bills" b on b."id" = p."bill_id"
        where b."deal_id" = "deals"."id" and p."deleted_at" is null
          and p."classification" = 'reservation'),
        case when "deals"."status" = 'won' then "deals"."actual_close_date" end)`;

/** `closedLimit` caps the closed-deal list: the page shows the latest 25, an export takes them all. */
export async function getSalesReport(filters: ReportFilters, closedLimit = 25) {
  const { context, currency, organizationWide } = await reportContext();
  const dealScope = organizationWide ? undefined : dealScopeFor(context);
  const propertyFilters = and(
    filters.development ? dealInDevelopment(filters.development) : undefined,
    filters.propertyType
      ? sql`exists (select 1 from properties p where p.id = ${deals.propertyId} and p.organization_id = ${context.organizationId} and p.property_type = ${filters.propertyType})`
      : undefined,
  );
  const scoped = and(
    eq(deals.organizationId, context.organizationId),
    // In the organization's currency only, as Forecasting adds them up.
    eq(deals.currency, currency),
    isNull(deals.deletedAt),
    dealScope,
    filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
    propertyFilters,
  );
  // Same rule as the dashboard: an archived client takes its open opportunities out of the
  // counts, but a sale stays a sale whatever became of the contact.
  const base = and(scoped, leadNotArchived);
  const saleDate = saleDateFor(filters);
  const closed = and(
    scoped,
    soldStatus(filters),
    gte(saleDate, filters.from),
    lt(saleDate, endExclusive(filters.to)),
  );
  const month = sql<string>`date_trunc('month', ${saleDate}::timestamp)::date`;
  const [summaryRows, pipelineRows, expectedRows, trendRows, closedRows] = await Promise.all([
    db
      .select({
        count: count(),
        value: sql<string>`coalesce(sum(${dealSaleValue}), 0)`,
        average: sql<string>`coalesce(avg(${dealSaleValue}), 0)`,
      })
      .from(deals)
      .where(closed),
    db
      .select({ count: count(), value: sum(deals.amount) })
      .from(deals)
      .where(and(base, eq(deals.status, "open"))),
    db
      .select({ count: count(), value: sum(deals.amount) })
      .from(deals)
      .where(
        and(
          base,
          eq(deals.status, "open"),
          // Looks ahead whatever the period: an expected date already past is overdue, not expected.
          gte(deals.expectedCloseDate, manilaDate()),
          lt(deals.expectedCloseDate, format(addDays(parseISO(manilaDate()), 30), "yyyy-MM-dd")),
        ),
      ),
    db
      .select({ month, count: count(), value: sql<string>`coalesce(sum(${dealSaleValue}), 0)` })
      .from(deals)
      .where(closed)
      .groupBy(month)
      .orderBy(asc(month)),
    db
      .select({
        id: deals.id,
        title: deals.title,
        amount: dealSaleValue,
        actualCloseDate: saleDate,
        agentFirstName: users.firstName,
        agentLastName: users.lastName,
        propertyTitle: properties.title,
      })
      .from(deals)
      .leftJoin(users, eq(deals.agentUserId, users.id))
      .leftJoin(properties, eq(deals.propertyId, properties.id))
      .where(closed)
      .orderBy(desc(saleDate), desc(deals.createdAt))
      .limit(closedLimit),
  ]);
  const summary = summaryRows[0];
  return {
    currency,
    summary: {
      closedDeals: summary?.count ?? 0,
      salesValue: number(summary?.value),
      averageDealValue: number(summary?.average),
      pipelineDeals: pipelineRows[0]?.count ?? 0,
      pipelineValue: number(pipelineRows[0]?.value),
      expectedClosings: expectedRows[0]?.count ?? 0,
      expectedClosingValue: number(expectedRows[0]?.value),
    },
    trend: trendRows.map((row) => ({
      month: String(row.month).slice(0, 7),
      deals: row.count,
      value: number(row.value),
    })),
    closedDeals: closedRows.map((row) => ({
      id: row.id,
      title: row.title,
      amount: number(row.amount),
      actualCloseDate: row.actualCloseDate,
      agentName: [row.agentFirstName, row.agentLastName].filter(Boolean).join(" ") || "Unassigned",
      propertyTitle: row.propertyTitle,
    })),
  };
}

export async function getForecastReport(filters: ReportFilters) {
  const { context, currency, organizationWide } = await reportContext();
  const cutoff = startOfMonth(parseISO(filters.to < manilaDate() ? filters.to : manilaDate()));
  const cutoffDate = format(cutoff, "yyyy-MM-dd");
  const common = and(
    eq(deals.organizationId, context.organizationId),
    eq(deals.currency, currency),
    isNull(deals.deletedAt),
    // Same rule as the dashboard: an archived client takes its opportunities out of the counts.
    leadNotArchived,
    organizationWide ? undefined : dealScopeFor(context),
    filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
    filters.development ? dealInDevelopment(filters.development) : undefined,
    filters.propertyType
      ? sql`exists (select 1 from properties p where p.id = ${deals.propertyId} and p.organization_id = ${context.organizationId} and p.property_type = ${filters.propertyType})`
      : undefined,
  );
  const base = and(
    common,
    eq(deals.status, "open"),
    gte(deals.expectedCloseDate, filters.from),
    lt(deals.expectedCloseDate, endExclusive(filters.to)),
  );
  const month = sql<string>`to_char(${deals.expectedCloseDate}, 'YYYY-MM')`;
  // Past sales by the same rule as the Sales report, so the projection counts reservations too.
  const saleDate = saleDateFor(filters);
  const salesMonth = sql<string>`to_char(${saleDate}, 'YYYY-MM')`;
  const weighted = sql<string>`coalesce(sum(coalesce(${deals.amount}, 0) * (${deals.probability} / 100.0)), 0)`;
  const [summaryRows, monthRows, stageRows, historyRows] = await Promise.all([
    db
      .select({ deals: count(), gross: sum(deals.amount), weighted })
      .from(deals)
      .where(base),
    db
      .select({ month, gross: sum(deals.amount), weighted, deals: count() })
      .from(deals)
      .where(base)
      .groupBy(month)
      .orderBy(asc(month)),
    db
      .select({
        stage: pipelineStages.name,
        gross: sum(deals.amount),
        weighted,
        deals: count(),
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
      .where(base)
      .groupBy(pipelineStages.id)
      .orderBy(desc(weighted)),
    db
      .select({ month: salesMonth, value: sql<string>`coalesce(sum(${dealSaleValue}), 0)` })
      .from(deals)
      .where(
        and(
          common,
          soldStatus(filters),
          gte(saleDate, format(addMonths(cutoff, -36), "yyyy-MM-dd")),
          lt(saleDate, cutoffDate),
        ),
      )
      .groupBy(salesMonth)
      .orderBy(asc(salesMonth)),
  ]);
  const summary = summaryRows[0];
  const history = monthlySalesHistory(
    historyRows.map((row) => ({ month: row.month, value: number(row.value) })),
    format(cutoff, "yyyy-MM"),
  );
  const arima = arimaForecast(history.map((point) => point.value));
  return {
    currency,
    arima: {
      model: arima?.model ?? null,
      observations: history.length,
      trainedThrough: format(addMonths(cutoff, -1), "yyyy-MM"),
      history: history.slice(-12),
      forecast:
        arima?.forecast.map((point, index) => ({
          month: format(addMonths(cutoff, index), "yyyy-MM"),
          ...point,
        })) ?? [],
    },
    summary: {
      deals: summary?.deals ?? 0,
      gross: number(summary?.gross),
      weighted: number(summary?.weighted),
    },
    monthly: monthRows.map((row) => ({
      month: String(row.month).slice(0, 7),
      gross: number(row.gross),
      weighted: number(row.weighted),
      deals: row.deals,
    })),
    stages: stageRows.map((row) => ({
      stage: row.stage,
      gross: number(row.gross),
      weighted: number(row.weighted),
      deals: row.deals,
    })),
  };
}

export async function getAgentReport(filters: ReportFilters) {
  // Sold in the period by the Sales report's rule: from the paid reservation, or Won only.
  const saleDate = saleDateFor(filters);
  const soldInPeriod = sql`${filters.sold ? sql`${deals.status} = 'won'` : sql`${deals.status} not in ('lost', 'cancelled')`} and ${saleDate} >= ${filters.from} and ${saleDate} < ${endExclusive(filters.to)}`;
  const { context, currency, organizationWide } = await reportContext();
  // The same data scope as the sales report, so a team lead sees their team in both.
  const userScope = organizationWide ? undefined : scopedAgentCondition(context);
  const scopedUserIds = db.select({ id: users.id }).from(users).where(userScope);
  // Money collected is billing data: read only for those who can see billing.
  const canSeeBilling = hasPermission(context, "billing.view");
  const [
    agentRows,
    leadRows,
    dealRows,
    activityRows,
    soldUnitRows,
    paymentRows,
    commissionRows,
    boardRows,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        current: sql<boolean>`${users.status} = 'active' and ${users.deletedAt} is null`,
      })
      .from(users)
      .where(
        and(
          eq(users.organizationId, context.organizationId),
          excludeSuperAdministrators(),
          userScope,
          filters.agent ? eq(users.id, filters.agent) : undefined,
        ),
      )
      .orderBy(asc(users.firstName)),
    db
      .select({
        userId: contacts.agentUserId,
        leads: count(),
        activeLeads: sql<number>`count(*) filter (where ${activeLead})`,
      })
      .from(contacts)
      .where(
        and(
          eq(contacts.organizationId, context.organizationId),
          isNull(contacts.deletedAt),
          gte(contacts.createdAt, manilaMidnight(filters.from)),
          lt(contacts.createdAt, manilaMidnight(endExclusive(filters.to))),
          organizationWide ? undefined : contactScopeCondition(context),
          filters.agent ? eq(contacts.agentUserId, filters.agent) : undefined,
        ),
      )
      .groupBy(contacts.agentUserId),
    db
      .select({
        userId: deals.agentUserId,
        deals: sql<number>`count(*) filter (where ${deals.createdAt} >= ${manilaMidnight(filters.from)} and ${deals.createdAt} < ${manilaMidnight(endExclusive(filters.to))})`,
        closed: sql<number>`count(*) filter (where ${soldInPeriod})`,
        sales: sql<string>`coalesce(sum(${dealSaleValue}) filter (where ${soldInPeriod}), 0)`,
        // Parking on the sales won: the slot list, or the older count for opportunities without one.
        parking: sql<string>`coalesce(sum(greatest(cardinality(${deals.parkingSlotIds}), ${deals.parkingSlotCount})) filter (where ${soldInPeriod}), 0)`,
      })
      .from(deals)
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          isNull(deals.deletedAt),
          // Opportunities started and sales made stay counted when the contact is archived
          // later, as on the dashboard.
          organizationWide ? undefined : dealScopeFor(context),
          filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
        ),
      )
      .groupBy(deals.agentUserId),
    db
      .select({ userId: activities.actorUserId, activities: count() })
      .from(activities)
      .where(
        and(
          eq(activities.organizationId, context.organizationId),
          gte(activities.createdAt, manilaMidnight(filters.from)),
          lt(activities.createdAt, manilaMidnight(endExclusive(filters.to))),
          organizationWide ? undefined : inArray(activities.actorUserId, scopedUserIds),
          filters.agent ? eq(activities.actorUserId, filters.agent) : undefined,
        ),
      )
      .groupBy(activities.actorUserId),
    db
      .select({
        userId: deals.agentUserId,
        type: sql<string>`coalesce(${unitTypes.name}, 'Unspecified')`,
        count: countDistinct(units.id),
      })
      .from(deals)
      .innerJoin(units, sql`${units.id} = any(${deals.unitIds})`)
      .innerJoin(properties, eq(units.propertyId, properties.id))
      .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          eq(properties.organizationId, context.organizationId),
          isNull(deals.deletedAt),
          soldStatus(filters),
          eq(deals.dealType, "sale"),
          gte(saleDate, filters.from),
          lt(saleDate, endExclusive(filters.to)),
          organizationWide ? undefined : dealScopeFor(context),
          filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
        ),
      )
      .groupBy(deals.agentUserId, unitTypes.name)
      .orderBy(asc(unitTypes.name)),
    // Each agent's payments in the period, on their opportunities: what was collected, and the
    // sales made (opportunities whose reservation was paid in the period).
    canSeeBilling
      ? db
          .select({
            userId: deals.agentUserId,
            collected: sql<string>`coalesce(sum(${payments.amount}), 0)`,
            // Each sale once, in the period its reservation was first paid; not if it fell through.
            sales: sql<number>`(count(distinct ${deals.id}) filter (where ${dealReservedOn} >= ${filters.from} and ${dealReservedOn} < ${endExclusive(filters.to)} and ${deals.status} not in ('lost', 'cancelled')))::int`,
            payments: sql<number>`count(*)::int`,
            monthly: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.classification} = 'monthly'), 0)`,
          })
          .from(payments)
          .innerJoin(bills, eq(bills.id, payments.billId))
          .innerJoin(deals, eq(deals.id, bills.dealId))
          .where(
            and(
              eq(payments.organizationId, context.organizationId),
              isNull(payments.deletedAt),
              isNull(deals.deletedAt),
              gte(payments.paidOn, filters.from),
              lt(payments.paidOn, endExclusive(filters.to)),
              organizationWide ? undefined : dealScopeFor(context),
              filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
            ),
          )
          .groupBy(deals.agentUserId)
      : [],
    // What each person earns on the opportunities won in the period: their own commission, so a
    // team lead's share of their agents' sales counts for them too.
    db
      .select({ userId: dealCommissions.userId, commission: sum(dealCommissions.amount) })
      .from(dealCommissions)
      .innerJoin(deals, eq(deals.id, dealCommissions.dealId))
      .where(
        and(
          eq(dealCommissions.organizationId, context.organizationId),
          eq(deals.status, "won"),
          isNull(deals.deletedAt),
          gte(deals.actualCloseDate, filters.from),
          lt(deals.actualCloseDate, endExclusive(filters.to)),
          organizationWide ? undefined : dealScopeFor(context),
          filters.agent ? eq(dealCommissions.userId, filters.agent) : undefined,
        ),
      )
      .groupBy(dealCommissions.userId),
    // Each person's cards on the pipeline board now, counted as the board shows them: closed
    // ones stay 90 days after their last change, archived contacts' leads are hidden.
    db
      .select({
        userId: deals.agentUserId,
        leads: sql<number>`(count(*) filter (where ${pipelineStages.slug} = 'leads'))::int`,
        opportunities: sql<number>`(count(*) filter (where ${pipelineStages.slug} = 'opportunity'))::int`,
        won: sql<number>`(count(*) filter (where ${pipelineStages.isWonStage}))::int`,
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          isNull(deals.deletedAt),
          leadNotArchived,
          or(eq(deals.status, "open"), sql`${deals.updatedAt} > now() - interval '90 days'`),
          organizationWide ? undefined : dealScopeFor(context),
          filters.agent ? eq(deals.agentUserId, filters.agent) : undefined,
        ),
      )
      .groupBy(deals.agentUserId),
  ]);
  const paid = new Map(paymentRows.map((row) => [row.userId, row]));
  const board = new Map(boardRows.map((row) => [row.userId, row]));
  const earned = new Map(commissionRows.map((row) => [row.userId, number(row.commission)]));
  const leads = new Map(leadRows.map((row) => [row.userId, row]));
  const dealMetrics = new Map(dealRows.map((row) => [row.userId, row]));
  const activityMetrics = new Map(activityRows.map((row) => [row.userId, row]));
  const soldUnitsByAgent = new Map<string | null, { type: string; count: number }[]>();
  for (const row of soldUnitRows) {
    const types = soldUnitsByAgent.get(row.userId) ?? [];
    types.push({ type: row.type, count: number(row.count) });
    soldUnitsByAgent.set(row.userId, types);
  }
  const agents = agentRows
    // A deactivated or archived agent stays listed for a period they had results in.
    .filter(
      (agent) =>
        agent.current ||
        leads.has(agent.id) ||
        Number(dealMetrics.get(agent.id)?.deals ?? 0) > 0 ||
        Number(dealMetrics.get(agent.id)?.closed ?? 0) > 0 ||
        paid.has(agent.id) ||
        earned.has(agent.id) ||
        activityMetrics.has(agent.id),
    )
    .map((agent) => {
      const lead = leads.get(agent.id);
      const deal = dealMetrics.get(agent.id);
      const soldUnitsByType = soldUnitsByAgent.get(agent.id) ?? [];
      return {
        id: agent.id,
        name: `${agent.firstName} ${agent.lastName}`,
        activeLeads: number(lead?.activeLeads),
        deals: number(deal?.deals),
        closedDeals: number(deal?.closed),
        soldUnits: soldUnitsByType.reduce((total, item) => total + item.count, 0),
        soldUnitsByType,
        soldParking: number(deal?.parking),
        salesValue: number(deal?.sales),
        /** Reservations paid in the period: the sales made. Null without View billing. */
        sales: canSeeBilling ? number(paid.get(agent.id)?.sales) : null,
        /** Their own commission on opportunities won in the period. */
        commission: earned.get(agent.id) ?? 0,
        /** Payments collected in the period on their opportunities. Null without View billing. */
        collected: canSeeBilling ? number(paid.get(agent.id)?.collected) : null,
        /** How many payments were received in the period. Null without View billing. */
        payments: canSeeBilling ? number(paid.get(agent.id)?.payments) : null,
        /** Monthly payments collected in the period. Null without View billing. */
        monthlyPaid: canSeeBilling ? number(paid.get(agent.id)?.monthly) : null,
        conversionRate: safeRate(deal?.closed ?? 0, lead?.leads ?? 0),
        /** Their cards on the pipeline board now: in Leads, Opportunity and the won stage. */
        board: {
          leads: number(board.get(agent.id)?.leads),
          opportunities: number(board.get(agent.id)?.opportunities),
          won: number(board.get(agent.id)?.won),
        },
        activities: activityMetrics.get(agent.id)?.activities ?? 0,
      };
    })
    // Ranked by the sales each person made (reservations paid), then what they collected; without
    // billing, by sales value. Won opportunities break the ties.
    .sort(
      (a, b) =>
        (b.sales ?? 0) - (a.sales ?? 0) ||
        (b.collected ?? 0) - (a.collected ?? 0) ||
        b.salesValue - a.salesValue ||
        b.closedDeals - a.closedDeals,
    );
  return { currency, agents, canSeeBilling };
}
