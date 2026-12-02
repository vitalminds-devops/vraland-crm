import { CalendarClock, CheckCircle2, CircleDollarSign, Handshake, Layers } from "lucide-react";

import { StatCard } from "@/components/common/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListRow, RowList } from "@/components/common/list-row";
import { SalesTrendChart } from "@/features/reports/components/report-charts";
import { ReportShell } from "@/features/reports/components/report-shell";
import { monthKeys } from "@/features/reports/lib/report-metrics";
import { getReportOptions, getSalesReport } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const filters = parseReportFilters(await searchParams);
  const [data, options] = await Promise.all([getSalesReport(filters), getReportOptions()]);

  const money = (value: number) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: data.currency,
      maximumFractionDigits: 0,
    }).format(value);
  const closeDate = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(
          new Date(`${value}T00:00:00Z`),
        )
      : "No close date";

  const trend = data.trend.length
    ? monthKeys(filters.from, filters.to).map(
        (month) =>
          data.trend.find((row) => row.month === month) ?? {
            month,
            deals: 0,
            value: 0,
          },
      )
    : [];

  return (
    <ReportShell
      title="Sales performance"
      description="Won opportunity values by close date."
      active="/reports/sales"
      filters={filters}
      options={options}
      extendedFilters
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Won opportunities"
          value={data.summary.closedDeals.toLocaleString()}
          detail={`${money(data.summary.salesValue)} total sales.`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Average sale value"
          value={money(data.summary.averageDealValue)}
          detail="Per opportunity won in this period."
          icon={CircleDollarSign}
        />
        <StatCard
          label="Current open pipeline"
          value={money(data.summary.pipelineValue)}
          detail={`${data.summary.pipelineDeals.toLocaleString()} open opportunities, across all close dates.`}
          icon={Layers}
        />
        <StatCard
          label="Upcoming closings"
          value={data.summary.expectedClosings.toLocaleString()}
          detail={`${money(data.summary.expectedClosingValue)} in the next 30 days.`}
          icon={CalendarClock}
        />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Sales values are not payments collected. The date range applies to won sales; open pipeline
        and upcoming closings reflect current opportunities.
      </p>

      <section className="mt-6 rounded-xl border border-border/50 bg-card p-5 shadow-xs dark:shadow-none">
        <h2 className="mb-5 font-semibold">Monthly won sales</h2>
        <SalesTrendChart data={trend} currency={data.currency} />
      </section>

      <section className="mt-6 overflow-hidden rounded-xl border border-border/50 bg-card shadow-xs dark:shadow-none">
        <div className="p-5">
          <h2 className="font-semibold">Won opportunities</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Showing {data.closedDeals.length.toLocaleString()} of{" "}
            {data.summary.closedDeals.toLocaleString()} won opportunities, most recent first. Export
            CSV for up to 10,000 rows.
          </p>
        </div>
        {data.closedDeals.length ? (
          <div className="px-5 pb-3">
            <RowList>
              {data.closedDeals.map((deal) => (
                <ListRow
                  key={deal.id}
                  href={`/deals/${deal.id}`}
                  label={`Open ${deal.title}`}
                  title={deal.title}
                  meta={[
                    `Agent: ${deal.agentName}`,
                    deal.propertyTitle ?? "No property",
                    `Closed ${closeDate(deal.actualCloseDate)}`,
                  ]}
                  aside={
                    <span className="text-[14px] font-semibold text-foreground">
                      {money(deal.amount)}
                    </span>
                  }
                />
              ))}
            </RowList>
          </div>
        ) : (
          <EmptyState icon={Handshake} title="No won sales in this period" />
        )}
      </section>
    </ReportShell>
  );
}
