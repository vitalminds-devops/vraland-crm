import "server-only";

import { requirePermission } from "@/lib/permissions/authorization";
import { resolveDataScope } from "@/lib/permissions/policy";
import {
  AGENDA_LIMIT,
  pipelineSummary,
  rankPriorities,
  revenueSeries,
} from "../lib/dashboard-shaping";
import { leadDaysLeft, leadExpiresOn } from "@/features/deals/lib/lead-expiry";
import { dashboardSections } from "@/lib/permissions/view-access";
import { manilaDate } from "@/lib/utils/manila-time";
import { ensurePipelineStages } from "@/features/deals/lib/ensure-pipeline-stages";
import { dashboardScope } from "./dashboard-scope.queries";
import { peopleRows } from "./dashboard-people.queries";
import { salesRows } from "./dashboard-sales.queries";
import { reservedMonthlyRows, reservedSalesRows } from "./dashboard-reserved.queries";
import { workRows } from "./dashboard-work.queries";
import { inventoryRows } from "./dashboard-inventory.queries";
import { teamRows } from "./dashboard-team.queries";
import { sellerRows } from "./dashboard-sellers.queries";
import { sellerSales } from "../lib/seller-sales";
import { roleSales } from "../lib/team-sales";
import type { DashboardPeriod } from "../lib/period";
import type { SoldCount } from "../lib/sold-count";

export async function getDashboardData(
  period: DashboardPeriod = "month",
  soldCount: SoldCount = "all",
  salesCount: SoldCount = "all",
  closedCount: SoldCount = "all",
  monthlyCount: SoldCount = "all",
) {
  const context = await requirePermission("dashboard.view");
  await ensurePipelineStages(context.organizationId);
  const scope = dashboardScope(context, period);
  const { now, organizationWide, canViewTasks, canViewCalendar } = scope;
  const sections = dashboardSections((key) => context.permissions.has(key));
  const [people, sales, reserved, reservedMonthly, work, inventory, team, sellers] =
    await Promise.all([
      peopleRows(scope),
      salesRows(scope),
      closedCount === "all" ? reservedSalesRows(scope) : null,
      monthlyCount === "all" ? reservedMonthlyRows(scope) : null,
      workRows(scope),
      inventoryRows(scope, soldCount),
      // Amounts collected are billing data, read only for those who see the payment figures.
      sections.kpis.collected ? teamRows(scope, salesCount) : null,
      sections.kpis.collected ? sellerRows(scope) : null,
    ]);
  const {
    organizationRows,
    activeLeadRows,
    newLeadRows,
    collectedRows,
    closedSalesRows,
    forecastRows,
    stageRows,
    taskRows,
    viewingRows,
    leadRows,
    taskLoadRows,
    completedTaskRows,
    collectedAllRows,
    expectedRows,
    closedRows,
    unitAvailabilityRows,
    parkingAvailabilityRows,
    propertyUnitRows,
    soldByTypeRows,
  } = { ...people, ...sales, ...work, ...inventory };

  const agenda = [
    ...(canViewTasks ? taskRows.map((item) => ({ ...item, source: "task" as const })) : []),
    ...(canViewCalendar
      ? viewingRows.map((item) => ({ ...item, source: "viewing" as const }))
      : []),
  ];
  const priorities = rankPriorities(agenda, now);

  const currency = organizationRows[0]?.currency ?? "PHP";
  return {
    currency,
    /** The period's first and last Manila day, for links to lists filtered the same way. */
    periodDays: {
      from: manilaDate(scope.periodFrom),
      to: manilaDate(new Date(scope.nextPeriodFrom.getTime() - 1)),
    },
    kpis: {
      activeLeads: activeLeadRows[0]?.value ?? 0,
      newContacts: newLeadRows[0]?.value ?? 0,
      payments: collectedRows[0]?.count ?? 0,
      collected: Number(collectedRows[0]?.value ?? 0),
      availableUnits: unitAvailabilityRows[0]?.available ?? 0,
      totalUnits: unitAvailabilityRows[0]?.total ?? 0,
      availableParking: parkingAvailabilityRows[0]?.available ?? 0,
      soldUnits: unitAvailabilityRows[0]?.sold ?? 0,
      soldParking: parkingAvailabilityRows[0]?.sold ?? 0,
      totalParking: parkingAvailabilityRows[0]?.total ?? 0,
      // Billing data: never sent without the payment figures.
      collectedAll: sections.kpis.collected ? Number(collectedAllRows[0]?.value ?? 0) : 0,
      collectedAllPayments: sections.kpis.collected ? (collectedAllRows[0]?.count ?? 0) : 0,
      // Billing data, like the payment figures.
      expected: sections.kpis.collected ? Number(expectedRows[0]?.value ?? 0) : 0,
      expectedLeft: sections.kpis.collected
        ? Number(expectedRows[0]?.value ?? 0) - Number(expectedRows[0]?.paid ?? 0)
        : 0,
    },
    revenueSeries: revenueSeries(reservedMonthly ?? closedSalesRows, forecastRows, now),
    pipeline: pipelineSummary(
      stageRows,
      // Sold counted from the paid reservation replaces Won; Lost stays as closed.
      closedRows[0] && reserved ? { ...closedRows[0], ...reserved } : closedRows[0],
      now,
      period,
    ),
    priorities,
    /** More tasks and viewings are due than the agenda shows. */
    moreAgenda: agenda.length > AGENDA_LIMIT,
    leads: leadRows.map((row) => ({
      id: row.id,
      title: row.title,
      agentName: [row.agentFirstName, row.agentLastName].filter(Boolean).join(" ") || null,
      daysLeft: leadDaysLeft(row.enteredLeads, now),
      expiresOn: leadExpiresOn(row.enteredLeads),
      total: row.total,
    })),
    taskLoad: {
      overdue: taskLoadRows[0]?.overdue ?? 0,
      dueToday: taskLoadRows[0]?.dueToday ?? 0,
      thisWeek: taskLoadRows[0]?.thisWeek ?? 0,
      unscheduled: taskLoadRows[0]?.unscheduled ?? 0,
      completedThisWeek: completedTaskRows[0]?.value ?? 0,
    },
    propertyUnits: propertyUnitRows,
    soldByType: soldByTypeRows,
    /** Null without the payment figures. */
    team: team ? roleSales(team.wonRows, team.collectedRows, team.peopleRows) : null,
    /** Each person's sales and amount collected; null without the payment figures. */
    sellers: sellers ? sellerSales(sellers.rows, sellers.names) : null,
    sections,
    organizationWide,
    scope: resolveDataScope(context),
    canOpenCalendar: canViewCalendar,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
