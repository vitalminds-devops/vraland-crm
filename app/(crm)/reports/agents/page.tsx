import { formatWholeMoney } from "@/lib/utils/money";
import { ChevronDown, Users } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { ReportShell } from "@/features/reports/components/report-shell";
import { getAgentReport, getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function AgentReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const filters = parseReportFilters(await searchParams);
  const [data, options] = await Promise.all([getAgentReport(filters), getReportOptions()]);

  const money = (value: number) => formatWholeMoney(value, data.currency) ?? "";

  const totals = data.agents.reduce(
    (acc, agent) => ({
      activeLeads: acc.activeLeads + agent.activeLeads,
      closedDeals: acc.closedDeals + agent.closedDeals,
      soldUnits: acc.soldUnits + agent.soldUnits,
      salesValue: acc.salesValue + agent.salesValue,
      activities: acc.activities + agent.activities,
      sales: acc.sales + (agent.sales ?? 0),
      collected: acc.collected + (agent.collected ?? 0),
      commission: acc.commission + agent.commission,
    }),
    {
      activeLeads: 0,
      closedDeals: 0,
      soldUnits: 0,
      salesValue: 0,
      activities: 0,
      sales: 0,
      collected: 0,
      commission: 0,
    },
  );

  // Compare the metric that determines the ranking for this viewer.
  const performance = (agent: (typeof data.agents)[number]) =>
    data.canSeeBilling ? (agent.sales ?? 0) : agent.salesValue;
  const topPerformance = Math.max(0, ...data.agents.map(performance));
  const columns = "xl:grid-cols-[minmax(12rem,1fr)_repeat(4,minmax(0,8rem))]";
  return (
    <ReportShell
      title="Leaderboard"
      description="Compare sales results and activity in the selected period."
      active="/reports/agents"
      filters={filters}
      options={options}
    >
      <section
        aria-label="Leaderboard summary"
        className="overflow-hidden rounded-xl border border-border bg-card"
      >
        <dl
          className={`-mt-px -ml-px grid grid-cols-2 ${data.canSeeBilling ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
        >
          <SummaryMetric
            label="People included"
            value={data.agents.length.toLocaleString()}
            detail={`${totals.activeLeads.toLocaleString()} active leads created in this period.`}
          />
          <SummaryMetric
            label="Won opportunities"
            value={totals.closedDeals.toLocaleString()}
            detail="Won in the selected period."
          />
          <SummaryMetric
            label="Units sold"
            value={totals.soldUnits.toLocaleString()}
            detail="Units in sale opportunities won in this period."
          />
          <SummaryMetric
            label="Sales value"
            value={money(totals.salesValue)}
            detail="Won opportunity values, not payments collected."
          />
          {data.canSeeBilling && (
            <>
              <SummaryMetric
                label="Sales"
                value={totals.sales.toLocaleString()}
                detail="Reservations paid in this period."
              />
              <SummaryMetric
                label="Collected"
                value={money(totals.collected)}
                detail="Payments received in this period."
              />
            </>
          )}
          <SummaryMetric
            label="Commissions"
            value={money(totals.commission)}
            detail="Earned on opportunities won in this period."
          />
          <SummaryMetric
            label="Activities"
            value={totals.activities.toLocaleString()}
            detail="Logged in period."
          />
        </dl>
      </section>

      <section
        aria-labelledby="leaderboard-results"
        className="mt-5 overflow-hidden rounded-xl border border-border/60 bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-4 sm:px-5">
          <div>
            <h2 id="leaderboard-results" className="text-base font-semibold">
              Results
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {data.canSeeBilling
                ? "Ranked by sales made, then amount collected."
                : "Ranked by sales value, then won opportunities."}
            </p>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {data.agents.length.toLocaleString()} people
          </span>
        </div>
        {data.agents.length ? (
          <>
            <div
              aria-hidden="true"
              className={`hidden gap-5 border-b border-border/60 px-5 py-2.5 text-right text-xs text-muted-foreground xl:grid ${columns}`}
            >
              <span className="text-left">Rank · Person</span>
              {data.canSeeBilling ? (
                <>
                  <span>Sales</span>
                  <span>Collected</span>
                  <span>Sales value</span>
                  <span>Won</span>
                </>
              ) : (
                <>
                  <span>Sales value</span>
                  <span>Won</span>
                  <span>Units sold</span>
                  <span>Commission</span>
                </>
              )}
            </div>
            <ol className="divide-y divide-border/60">
              {data.agents.map((agent, index) => (
                <li
                  key={agent.id}
                  className={`px-4 py-4 sm:px-5 print:break-inside-avoid ${index === 0 ? "bg-primary/[0.025]" : ""}`}
                >
                  <div className={`grid items-center gap-x-5 gap-y-4 ${columns}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-label={`Rank ${index + 1}`}
                        className={`inline-grid size-9 shrink-0 place-items-center rounded-lg text-sm font-semibold tabular-nums ${index === 0 ? "bg-primary text-primary-foreground" : index < 3 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[15px] font-semibold">{agent.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {agent.soldUnits.toLocaleString()} units sold ·{" "}
                          {agent.activities.toLocaleString()} activities
                        </p>
                        {topPerformance > 0 && (
                          <div
                            role="progressbar"
                            aria-label={
                              data.canSeeBilling
                                ? "Sales against the top seller"
                                : "Sales value against the top seller"
                            }
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round((performance(agent) / topPerformance) * 100)}
                            title={
                              data.canSeeBilling
                                ? `${agent.sales?.toLocaleString() ?? 0} sales`
                                : `${money(agent.salesValue)} sales value`
                            }
                            className="mt-2 h-1 w-full max-w-40 overflow-hidden rounded-full bg-muted-foreground/15"
                          >
                            <div
                              className="h-full rounded-full bg-brand-4"
                              style={{ width: `${(performance(agent) / topPerformance) * 100}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-5 gap-y-3 tabular-nums sm:grid-cols-4 xl:contents">
                      {data.canSeeBilling ? (
                        <>
                          <Figure
                            label="Sales"
                            value={(agent.sales ?? 0).toLocaleString()}
                            strong
                          />
                          <Figure
                            label="Collected"
                            value={money(agent.collected ?? 0)}
                            tone="collected"
                          />
                          <Figure label="Sales value" value={money(agent.salesValue)} />
                          <Figure label="Won" value={agent.closedDeals.toLocaleString()} />
                        </>
                      ) : (
                        <>
                          <Figure label="Sales value" value={money(agent.salesValue)} strong />
                          <Figure label="Won" value={agent.closedDeals.toLocaleString()} />
                          <Figure label="Units sold" value={agent.soldUnits.toLocaleString()} />
                          <Figure label="Commission" value={money(agent.commission)} />
                        </>
                      )}
                    </dl>
                  </div>
                  <details data-leaderboard-breakdown className="group mt-3">
                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                      View breakdown
                      <ChevronDown
                        aria-hidden="true"
                        className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      />
                    </summary>
                    <div className="mt-3 space-y-3 border-t border-border/40 pt-3">
                      <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                        <div>
                          <dt className="text-muted-foreground">Active leads</dt>
                          <dd className="mt-1 font-medium tabular-nums">
                            {agent.activeLeads.toLocaleString()}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Opportunities created</dt>
                          <dd className="mt-1 font-medium tabular-nums">
                            {agent.deals.toLocaleString()}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Won / leads</dt>
                          <dd className="mt-1 font-medium tabular-nums">{agent.conversionRate}%</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Commission</dt>
                          <dd className="mt-1 font-medium tabular-nums">
                            {money(agent.commission)}
                          </dd>
                        </div>
                      </dl>
                      {agent.soldUnitsByType.length > 0 && (
                        <dl
                          aria-label="Units sold by type"
                          className="flex flex-wrap gap-x-5 gap-y-1 text-xs"
                        >
                          {agent.soldUnitsByType.map((item) => (
                            <div key={item.type} className="flex items-baseline gap-1.5">
                              <dt className="text-muted-foreground">{item.type}</dt>
                              <dd className="font-medium tabular-nums">
                                {item.count.toLocaleString()}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <EmptyState
            icon={Users}
            title="No one to compare"
            description="No sales activity in this period."
          />
        )}
      </section>
    </ReportShell>
  );
}

/** One of an agent's figures: its name over its value. */
function Figure({
  label,
  value,
  strong = false,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "collected";
}) {
  return (
    <div className="min-w-0 xl:text-right">
      <dt className="text-xs text-muted-foreground xl:sr-only">{label}</dt>
      <dd
        className={
          strong
            ? "mt-1 break-words text-[15px] font-semibold text-foreground xl:mt-0"
            : tone === "collected"
              ? "mt-1 break-words text-sm font-medium text-emerald-700 xl:mt-0 dark:text-emerald-400"
              : "mt-1 break-words text-sm font-medium text-foreground xl:mt-0"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function SummaryMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 border-t border-l border-border px-4 py-3.5 sm:px-5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold tracking-tight tabular-nums sm:text-xl">
        {value}
      </dd>
      <dd className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</dd>
    </div>
  );
}
