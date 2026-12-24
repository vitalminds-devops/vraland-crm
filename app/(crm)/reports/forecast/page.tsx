import { formatAmount } from "@/lib/utils/money";
import { ChartNoAxesCombined, ChevronDown } from "lucide-react";
import { ArimaForecastChart, ForecastChart } from "@/features/reports/components/report-charts";
import { ListRow, RowList } from "@/components/common/list-row";
import { ReportShell } from "@/features/reports/components/report-shell";
import { SegmentedLinks } from "@/components/common/segmented-links";
import { soldCounts } from "@/features/dashboard/lib/sold-count";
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
      title="Forecast"
      description="What open opportunities should bring in, and a projection from past sales."
      active="/reports/forecast"
      filters={filters}
      options={options}
      extendedFilters
      toolbar={
        <SegmentedLinks
          label="Count as sold"
          options={soldCounts.map((option) => {
            const query = new URLSearchParams(
              Object.entries(filters).filter((entry): entry is [string, string] =>
                Boolean(entry[1]),
              ),
            );
            if (option.id === "won") query.set("sold", "won");
            else query.delete("sold");
            return {
              href: `/reports/forecast?${query}`,
              label: option.label,
              active: option.id === (filters.sold ?? "all"),
            };
          })}
        />
      }
    >
      <section
        aria-label="Pipeline forecast summary"
        className="overflow-hidden rounded-xl border border-border bg-card"
      >
        <dl className="grid grid-cols-2 sm:grid-cols-3">
          <div className="col-span-2 border-b border-border bg-primary/5 p-4 sm:col-span-1 sm:border-r sm:border-b-0 sm:p-5">
            <dt className="text-xs font-medium text-primary">Weighted sales forecast</dt>
            <dd className="mt-2 break-words text-2xl font-semibold tracking-tight text-primary tabular-nums">
              {money(data.summary.weighted)}
            </dd>
            <dd className="mt-1.5 text-xs leading-5 text-muted-foreground">
              Value × close chance.
            </dd>
          </div>
          <div className="border-r border-border p-4 sm:p-5">
            <dt className="text-xs text-muted-foreground">Total pipeline value</dt>
            <dd className="mt-2 break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
              {money(data.summary.gross)}
            </dd>
            <dd className="mt-1.5 text-xs leading-5 text-muted-foreground">Full value, open.</dd>
          </div>
          <div className="p-4 sm:p-5">
            <dt className="text-xs text-muted-foreground">Expected opportunities</dt>
            <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
              {data.summary.deals.toLocaleString()}
            </dd>
            <dd className="mt-1.5 text-xs leading-5 text-muted-foreground">
              Expected to close in the period.
            </dd>
          </div>
        </dl>
      </section>
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card">
          <header className="border-b border-border/60 px-4 py-4 sm:px-5">
            <h2 className="text-sm font-semibold">Pipeline by expected close month</h2>
          </header>
          <div className="p-3 sm:p-5">
            {data.monthly.length ? (
              <ForecastChart data={data.monthly} currency={data.currency} />
            ) : (
              <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-4 py-6 text-center">
                <ChartNoAxesCombined
                  aria-hidden="true"
                  className="mb-1 size-7 text-muted-foreground"
                />
                <p className="text-sm font-medium">
                  No open opportunities expected in this period.
                </p>
                <p className="text-xs text-muted-foreground">
                  Try another date range or adjust the filters.
                </p>
              </div>
            )}
          </div>
        </section>
        <section className="min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card">
          <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-4 sm:px-5">
            <h2 className="text-sm font-semibold">Forecast by stage</h2>
            <span className="text-xs text-muted-foreground">Weighted value</span>
          </header>
          {data.stages.length ? (
            <ul className="divide-y divide-border/60">
              {data.stages.map((row) => (
                <li key={row.stage} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="min-w-0 break-words text-sm font-medium">{row.stage}</h3>
                    <span className="text-sm font-semibold tabular-nums">
                      {money(row.weighted)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.deals.toLocaleString()} {row.deals === 1 ? "opportunity" : "opportunities"}{" "}
                    · Total {money(row.gross)}
                  </p>
                  {data.summary.weighted > 0 && (
                    <div
                      role="progressbar"
                      aria-label={`${row.stage} share of weighted forecast`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((row.weighted / data.summary.weighted) * 100)}
                      className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/15"
                    >
                      <div
                        className="h-full rounded-full bg-brand-4"
                        style={{ width: `${(row.weighted / data.summary.weighted) * 100}%` }}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              No open opportunities expected in this period.
            </p>
          )}
        </section>
      </div>
      <section
        className="mt-5 min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card"
        aria-label="ARIMA sales forecast"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 px-4 py-4 sm:px-5">
          <div className="min-w-0 max-w-2xl">
            <h2 className="text-sm font-semibold">Historical sales projection</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              From {data.arima.observations} months of {filters.sold ? "won sales" : "sales"}{" "}
              through {reportMonth(data.arima.trainedThrough)}. Next six months, whatever the dates.
            </p>
          </div>
          {data.arima.forecast.length > 0 && (
            <dl>
              <dt className="text-xs text-muted-foreground">Projected sales · Next six months</dt>
              <dd className="mt-1 break-words text-xl font-semibold tracking-tight text-primary tabular-nums">
                {money(data.arima.forecast.reduce((sum, point) => sum + point.value, 0))}
              </dd>
            </dl>
          )}
        </header>
        {data.arima.forecast.length ? (
          <>
            <div className="grid min-w-0 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="min-w-0 p-3 sm:p-5">
                <ArimaForecastChart
                  history={data.arima.history}
                  forecast={data.arima.forecast}
                  currency={data.currency}
                />
              </div>
              <div className="min-w-0 border-t border-border/60 px-4 py-2 sm:px-5 xl:border-t-0 xl:border-l">
                <RowList>
                  {data.arima.forecast.map((point) => (
                    <ListRow
                      key={point.month}
                      title={reportMonth(point.month)}
                      meta={[`Between ${money(point.lower)} and ${money(point.upper)}`]}
                      aside={
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {money(point.value)}
                        </span>
                      }
                    />
                  ))}
                </RowList>
              </div>
            </div>
            <details
              data-forecast-method
              className="group border-t border-border/60 px-4 py-3 sm:px-5"
            >
              <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                Forecast method{" "}
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <p className="mt-2 max-w-3xl text-xs leading-5 text-muted-foreground">
                {data.arima.model && (
                  <span className="font-medium text-foreground">{data.arima.model}. </span>
                )}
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
            </details>
          </>
        ) : (
          <p className="px-4 py-8 text-sm leading-6 text-muted-foreground sm:px-5">
            Needs at least six months of sales.
          </p>
        )}
      </section>
    </ReportShell>
  );
}
const currency = (code: string) => (value: number) => formatAmount(value, code) ?? "";
