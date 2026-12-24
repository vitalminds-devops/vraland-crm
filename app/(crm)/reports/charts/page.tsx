import type { ReactNode } from "react";

import {
  ArimaForecastChart,
  PeopleChart,
  SalesTrendChart,
} from "@/features/reports/components/report-charts";
import { ReportShell } from "@/features/reports/components/report-shell";
import { fillTrend } from "@/features/reports/lib/report-metrics";
import {
  getAgentReport,
  getForecastReport,
  getReportOptions,
  getSalesReport,
} from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";

/** Every report chart on one page, each with a link to its full report. */
export default async function ChartsReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const params = await searchParams;
  const filters = parseReportFilters(params);
  // The pipeline looks ahead from today whatever the dates; the other filters still apply.
  const ahead = parseReportFilters(
    { ...params, from: undefined, to: undefined },
    new Date(),
    "ahead",
  );
  const [sales, forecast, people, options] = await Promise.all([
    getSalesReport(filters, 0),
    getForecastReport(ahead),
    getAgentReport(filters),
    getReportOptions(),
  ]);
  const query = new URLSearchParams(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );

  return (
    <ReportShell
      title="Charts"
      description="Sales, leaderboard, commissions and forecast as charts."
      active="/reports/charts"
      filters={filters}
      options={options}
      extendedFilters
      exportable={false}
    >
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartPanel
          title={filters.sold ? "Won sales by month" : "Sales by month"}
          href={`/reports/sales?${query}`}
          className="xl:col-span-2"
        >
          <SalesTrendChart
            data={fillTrend(sales.trend, filters.from, filters.to)}
            currency={sales.currency}
          />
        </ChartPanel>
        <ChartPanel title="Leaderboard · sales value" href={`/reports/agents?${query}`}>
          <PeopleChart
            rows={people.agents.map((agent, index) => ({
              id: agent.id,
              name: agent.name,
              value: agent.salesValue,
              color: colorOf(index),
            }))}
            currency={sales.currency}
            label="Sales value"
          />
        </ChartPanel>
        <ChartPanel title="Commissions" href={`/reports/commissions?${query}`}>
          <PeopleChart
            rows={people.agents.map((agent, index) => ({
              id: agent.id,
              name: agent.name,
              value: agent.commission,
              color: colorOf(index),
            }))}
            currency={sales.currency}
            label="Commission"
          />
        </ChartPanel>
        <ChartPanel title="Units sold" href={`/reports/agents?${query}`}>
          <PeopleChart
            rows={people.agents.map((agent, index) => ({
              id: agent.id,
              name: agent.name,
              value: agent.soldUnits,
              color: colorOf(index),
            }))}
            currency={sales.currency}
            label="Units sold"
            count
          />
        </ChartPanel>
        <ChartPanel title="Parking sold" href={`/reports/agents?${query}`}>
          <PeopleChart
            rows={people.agents.map((agent, index) => ({
              id: agent.id,
              name: agent.name,
              value: agent.soldParking,
              color: colorOf(index),
            }))}
            currency={sales.currency}
            label="Parking sold"
            count
          />
        </ChartPanel>
        {people.canSeeBilling && (
          <ChartPanel title="Paid monthly" href={`/reports/agents?${query}`}>
            <PeopleChart
              rows={people.agents.map((agent, index) => ({
                id: agent.id,
                name: agent.name,
                value: agent.monthlyPaid ?? 0,
                color: colorOf(index),
              }))}
              currency={sales.currency}
              label="Paid monthly"
            />
          </ChartPanel>
        )}
        <ChartPanel
          title="Projection · next six months"
          href="/reports/forecast"
          className="xl:col-span-2"
        >
          {forecast.arima.forecast.length ? (
            <ArimaForecastChart
              history={forecast.arima.history}
              forecast={forecast.arima.forecast}
              currency={forecast.currency}
            />
          ) : (
            <p className="py-10 text-center text-[13px] text-muted-foreground">
              Needs at least six months of won sales.
            </p>
          )}
        </ChartPanel>
      </div>
    </ReportShell>
  );
}

/** Each person's colour, by their place in the list, so they match on every chart. */
const colorOf = (index: number) => `var(--chart-${(index % 8) + 1})`;

function ChartPanel({
  title,
  href,
  className,
  children,
}: {
  title: string;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card ${className ?? ""}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
        <h2 className="text-[14px] font-semibold">{title}</h2>
        <a
          href={href}
          className="text-[13px] whitespace-nowrap text-muted-foreground underline underline-offset-4 hover:text-foreground print:hidden"
        >
          Full report →
        </a>
      </header>
      <div className="p-3 sm:p-4">{children}</div>
    </section>
  );
}
