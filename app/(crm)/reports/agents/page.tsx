import { formatWholeMoney } from "@/lib/utils/money";

import { LeaderboardTable } from "@/features/reports/components/leaderboard-table";
import { ReportShell } from "@/features/reports/components/report-shell";
import { parseLeaderboardRank, rankLeaderboard } from "@/features/reports/lib/leaderboard";
import { getAgentReport, getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function AgentReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const params = await searchParams;
  const filters = parseReportFilters(params);
  const [data, options] = await Promise.all([getAgentReport(filters), getReportOptions()]);
  const rank = parseLeaderboardRank(params.rank, data.canSeeBilling);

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

      <LeaderboardTable
        people={rankLeaderboard(data.agents, rank)}
        rank={rank}
        canSeeBilling={data.canSeeBilling}
        rankHref={(item) => {
          const query = new URLSearchParams(
            Object.entries(params).flatMap(([key, value]) =>
              // Only this report's filters: it hides the property ones.
              typeof value === "string" && ["from", "to", "agent"].includes(key)
                ? [[key, value]]
                : [],
            ),
          );
          if (item !== "value") query.set("rank", item);
          return `/reports/agents${query.size ? `?${query}` : ""}`;
        }}
      />
    </ReportShell>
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
