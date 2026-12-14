import "server-only";

import { addDays } from "date-fns";
import { and, eq, isNull, sql } from "drizzle-orm";

import { activeLead } from "@/features/contacts/lib/contact-stage-sql";
import { contacts, deals, properties, tasks } from "@/db/schema";
import { hasOrganizationWideAccess, type AuthorizationContext } from "@/lib/permissions/policy";
import {
  dataScopeCondition,
  contactScopeCondition,
  dealScopeCondition,
} from "@/lib/permissions/scope";
import { startOfManilaDay, startOfManilaMonth, startOfManilaWeek } from "@/lib/utils/manila-time";
import { leadNotArchived } from "@/features/deals/lib/lead-not-archived";
import { periodStart, type DashboardPeriod } from "../lib/period";

/**
 * Dates, permissions and the visibility conditions every dashboard section reads. `period` sets
 * what the period figures count: this month so far, or this year so far.
 */
export function dashboardScope(context: AuthorizationContext, period: DashboardPeriod = "month") {
  const now = new Date();
  const periodFrom = periodStart(period, now);
  const nextPeriodFrom = periodStart(period, now, 1);
  const previousPeriodFrom = periodStart(period, now, -1);
  const monthStart = startOfManilaMonth(now);
  const nextMonthStart = startOfManilaMonth(now, 1);
  const previousMonthStart = startOfManilaMonth(now, -1);
  const todayStart = startOfManilaDay(now);
  const priorityWindowEnd = new Date(startOfManilaDay(now, 8).getTime() - 1);
  const closingWindowEnd = addDays(now, 30);
  const tomorrowStart = startOfManilaDay(now, 1);
  const weekStart = startOfManilaWeek(now);
  const organizationWide = hasOrganizationWideAccess(context);

  const canViewDeals = context.permissions.has("deals.view");
  const canViewContacts = context.permissions.has("contacts.view");
  const canViewProperties = context.permissions.has("properties.view");
  const canViewTasks = context.permissions.has("tasks.view");
  const canViewCalendar = context.permissions.has("calendar.view");

  const contactScope = organizationWide ? undefined : contactScopeCondition(context);
  const propertyScope = organizationWide
    ? undefined
    : dataScopeCondition(context, {
        organizationId: properties.organizationId,
      });
  const dealAccess = organizationWide ? undefined : dealScopeCondition(context);
  const dealScope = and(dealAccess, leadNotArchived);
  // Sales are added up in the organization's currency, as Forecasting does; an opportunity in
  // another currency would be counted as if it were pesos.
  const inOrganizationCurrency = sql`${deals.currency} = (select o.currency from organizations o where o.id = ${context.organizationId})`;
  // Closed outcomes count whatever became of the contact: lead expiry archives it, and archiving
  // must not rewrite how many were won or lost in a past month.
  // The same people's tasks as the Tasks page: a broker sees their team's, an agent their own.
  const taskScope = organizationWide
    ? undefined
    : dataScopeCondition(context, {
        organizationId: tasks.organizationId,
        ownerUserId: tasks.assignedUserId,
      });
  // Every contact created, whatever became of it: converting or archiving (lead expiry archives
  // them) must not shrink a past month.
  const newContactCondition = and(
    eq(contacts.organizationId, context.organizationId),
    contactScope,
  );
  const activeLeadCondition = and(
    eq(contacts.organizationId, context.organizationId),
    activeLead,
    isNull(contacts.deletedAt),
    contactScope,
  );
  const monthExpression = sql<string>`date_trunc('month', ${deals.actualCloseDate}::timestamp)::date`;
  const forecastMonthExpression = sql<string>`date_trunc('month', ${deals.expectedCloseDate}::timestamp)::date`;

  return {
    context,
    now,
    period,
    periodFrom,
    nextPeriodFrom,
    previousPeriodFrom,
    monthStart,
    nextMonthStart,
    previousMonthStart,
    todayStart,
    priorityWindowEnd,
    closingWindowEnd,
    tomorrowStart,
    weekStart,
    organizationWide,
    canViewDeals,
    canViewContacts,
    canViewProperties,
    canViewTasks,
    canViewCalendar,
    contactScope,
    propertyScope,
    dealAccess,
    dealScope,
    inOrganizationCurrency,
    taskScope,
    newContactCondition,
    activeLeadCondition,
    monthExpression,
    forecastMonthExpression,
  };
}

export type DashboardScope = ReturnType<typeof dashboardScope>;
