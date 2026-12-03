import { ArimaForecastChart, ForecastChart } from "@/features/reports/components/report-charts";
import { ListRow, RowList } from "@/components/common/list-row";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { ReportEmpty, ReportShell } from "@/features/reports/components/report-shell";
import { getForecastReport, getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { reportMonth } from "@/features/reports/lib/report-metrics";
export default async function ForecastReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const filters = parseReportFilters(await searchParams, new Date(), "ahead");
  const [data, options] = await Promise.all([getForecastReport(filters), getReportOptions()]);
  const money = currency(data.currency);
  return (
    <ReportShell
      title="Sales forecasting"
      description="Expected sales from open opportunities and projections based on past sales."
      active="/reports/forecast"
      filters={filters}
      options={options}
      extendedFilters
    >
      <StatStrip>
        <StatCard
          label="Expected opportunities"
          value={String(data.summary.deals)}
          detail="Open opportunities expected to close in this period."
        />
        <StatCard
          label="Total pipeline value"
          value={money(data.summary.gross)}
          detail="Full value of those open opportunities."
        />
        <StatCard
          label="Weighted sales forecast"
          value={money(data.summary.weighted)}
          detail="Opportunity value × probability of closing."
        />
      </StatStrip>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="mb-5 font-semibold">Pipeline by expected close month</h2>
          <ForecastChart data={data.monthly} currency={data.currency} />
        </section>
        <section className="overflow-hidden rounded-xl border bg-card">
          <h2 className="p-5 font-semibold">Forecast by stage</h2>
          {data.stages.length ? (
            <div className="px-5 pb-3">
              <RowList>
                {data.stages.map((row) => (
                  <ListRow
                    key={row.stage}
                    title={row.stage}
                    meta={[
                      `${row.deals.toLocaleString()} ${row.deals === 1 ? "opportunity" : "opportunities"}`,
                      `Total ${money(row.gross)}`,
                    ]}
                    aside={
                      <>
                        <span className="text-[14px] font-semibold text-foreground">
                          {money(row.weighted)}
                        </span>{" "}
                        weighted
                        {data.summary.weighted > 0 && (
                          <div
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round((row.weighted / data.summary.weighted) * 100)}
                            className="mt-1.5 ml-auto h-1.5 w-32 overflow-hidden rounded-full bg-muted"
                          >
                            <div
                              className="h-full rounded-full bg-brand-1/70"
                              style={{ width: `${(row.weighted / data.summary.weighted) * 100}%` }}
                            />
                          </div>
                        )}
                      </>
                    }
                  />
                ))}
              </RowList>
            </div>
          ) : (
            <ReportEmpty>No open opportunities expected in this period.</ReportEmpty>
          )}
        </section>
      </div>
      <section className="mt-6 rounded-xl border bg-card p-5" aria-label="ARIMA sales forecast">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Historical sales projection</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Based on {data.arima.observations} completed months of won sales through{" "}
              {reportMonth(data.arima.trainedThrough)}. Agent, development and property type filters
              apply. This six-month projection is separate from the selected pipeline period.
            </p>
          </div>
          {data.arima.model && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {data.arima.model}
            </span>
          )}
        </header>
        {data.arima.forecast.length ? (
          <>
            <p className="mb-4 text-sm">
              Projected sales over the next six months:{" "}
              <strong>
                {money(data.arima.forecast.reduce((sum, point) => sum + point.value, 0))}
              </strong>
            </p>
            <ArimaForecastChart
              history={data.arima.history}
              forecast={data.arima.forecast}
              currency={data.currency}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              The shaded band shows a 95% model prediction interval. Forecasts use up to 36
              completed months in {data.currency}; actual sales may fall outside this range.{" "}
              <a
                href="https://otexts.com/fpp3/arima.html"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline"
              >
                About ARIMA
              </a>
            </p>
            <div className="mt-4">
              <RowList>
                {data.arima.forecast.map((point) => (
                  <ListRow
                    key={point.month}
                    title={reportMonth(point.month)}
                    meta={[`Between ${money(point.lower)} and ${money(point.upper)}`]}
                    aside={
                      <span className="text-[14px] font-semibold text-foreground">
                        {money(point.value)}
                      </span>
                    }
                  />
                ))}
              </RowList>
            </div>
          </>
        ) : (
          <ReportEmpty>
            At least six completed months of sales history, including recorded sales, are needed to
            fit an ARIMA forecast. Add actual close dates and amounts to won deals.
          </ReportEmpty>
        )}
      </section>
    </ReportShell>
  );
}
const currency = (code: string) => (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: code,
    maximumFractionDigits: 2,
  }).format(value);
