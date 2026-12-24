import { formatWholeMoney } from "@/lib/utils/money";

import { LeaderboardTable } from "@/features/reports/components/leaderboard-table";
import { ReportShell } from "@/features/reports/components/report-shell";
import { SegmentedLinks } from "@/components/common/segmented-links";
import { soldCounts } from "@/features/dashboard/lib/sold-count";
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
      description="Who sold the most in the period."
      active="/reports/agents"
      filters={filters}
      options={options}
      toolbar={
        <SegmentedLinks
          label="Count as sold"
          options={soldCounts.map((option) => {
            const query = new URLSearchParams(
              Object.entries(params).flatMap(([key, value]) =>
                typeof value === "string" && ["from", "to", "agent", "rank"].includes(key)
                  ? [[key, value]]
                  : [],
              ),
            );
            if (option.id === "won") query.set("sold", "won");
            return {
              href: `/reports/agents?${query}`,
              label: option.label,
              active: option.id === (filters.sold ?? "all"),
            };
          })}
        />
      }
    >
      <section
        aria-label="Leaderboard summary"
        className="overflow-hidden rounded-xl border border-border bg-card"
      >
        {/* Everything here is for the period chosen above; the people count is in Results. */}
        <dl
          className={`-mt-px -ml-px grid grid-cols-2 ${data.canSeeBilling ? "lg:grid-cols-6" : "lg:grid-cols-4"}`}
        >
          <SummaryMetric
            label={filters.sold ? "Won" : "Sold"}
            value={totals.closedDeals.toLocaleString()}
          />
          <SummaryMetric label="Units sold" value={totals.soldUnits.toLocaleString()} />
          <SummaryMetric label="Sales value" value={money(totals.salesValue)} />
          {data.canSeeBilling && (
            <>
              <SummaryMetric label="Reservations paid" value={totals.sales.toLocaleString()} />
              <SummaryMetric label="Collected" value={money(totals.collected)} />
            </>
          )}
          <SummaryMetric label="Commissions" value={money(totals.commission)} />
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
              typeof value === "string" && ["from", "to", "agent", "sold"].includes(key)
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

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-t border-l border-border px-4 py-3.5 sm:px-5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold tracking-tight tabular-nums sm:text-xl">
        {value}
      </dd>
    </div>
  );
}
