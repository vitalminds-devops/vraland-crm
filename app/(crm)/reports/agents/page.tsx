import {
  Activity,
  CheckCircle2,
  CircleDollarSign,
  Coins,
  Handshake,
  Users,
  Wallet,
} from "lucide-react";

import { StatCard, StatStrip } from "@/components/common/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListRow, RowList } from "@/components/common/list-row";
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

  const money = (value: number) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: data.currency,
      maximumFractionDigits: 0,
    }).format(value);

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

  // Each agent's bar is measured against the top seller.
  const topSales = Math.max(0, ...data.agents.map((agent) => agent.salesValue));
  return (
    <ReportShell
      title="Leaderboard"
      description="Compare sales results and activity in the selected period."
      active="/reports/agents"
      filters={filters}
      options={options}
    >
      <StatStrip>
        <StatCard
          label="People included"
          value={data.agents.length.toLocaleString()}
          detail={`${totals.activeLeads.toLocaleString()} active leads created in this period.`}
          icon={Users}
        />
        <StatCard
          label="Won opportunities"
          value={totals.closedDeals.toLocaleString()}
          detail="Won in the selected period."
          icon={CheckCircle2}
        />
        <StatCard
          label="Units sold"
          value={totals.soldUnits.toLocaleString()}
          detail="Units in sale opportunities won in this period."
        />
        <StatCard
          label="Sales value"
          value={money(totals.salesValue)}
          detail="Won opportunity values, not payments collected."
          icon={CircleDollarSign}
        />
        {data.canSeeBilling && (
          <>
            <StatCard
              label="Sales"
              value={totals.sales.toLocaleString()}
              detail="Reservations paid in this period."
              icon={Handshake}
            />
            <StatCard
              label="Collected"
              value={money(totals.collected)}
              detail="Payments received in this period."
              icon={Wallet}
            />
          </>
        )}
        <StatCard
          label="Commissions"
          value={money(totals.commission)}
          detail="Earned on opportunities won in this period."
          icon={Coins}
        />
        <StatCard
          label="Activities"
          value={totals.activities.toLocaleString()}
          detail="Logged in period."
          icon={Activity}
        />
      </StatStrip>

      <section className="mt-6 overflow-hidden rounded-xl border border-border/50 bg-card shadow-xs dark:shadow-none">
        <div className="p-5">
          <h2 className="font-semibold">Results</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.canSeeBilling
              ? "Ranked by sales made, then amount collected."
              : "Ranked by sales value, then won opportunities."}
          </p>
        </div>
        {data.agents.length ? (
          <div className="px-5 pb-3">
            <RowList>
              {data.agents.map((agent, index) => (
                <ListRow
                  key={agent.id}
                  title={
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs tabular-nums">
                        {index + 1}
                      </span>
                      {agent.name}
                    </span>
                  }
                  meta={[
                    `${agent.soldUnits.toLocaleString()} units sold`,
                    `${agent.activeLeads.toLocaleString()} active leads`,
                    `${agent.deals.toLocaleString()} opportunities created`,
                    `${agent.activities.toLocaleString()} activities`,
                    `Won / leads ${agent.conversionRate}%`,
                  ]}
                  aside={
                    <div className="min-w-0">
                      {/* The figures side by side, each named, so a row reads at a glance. */}
                      <dl className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-right tabular-nums">
                        <Figure label="Sales value" value={money(agent.salesValue)} strong />
                        <Figure label="Won" value={agent.closedDeals.toLocaleString()} />
                        {agent.sales !== null && (
                          <Figure label="Sales" value={agent.sales.toLocaleString()} />
                        )}
                        <Figure label="Commission" value={money(agent.commission)} />
                        {agent.collected !== null && (
                          <Figure
                            label="Collected"
                            value={money(agent.collected)}
                            tone="collected"
                          />
                        )}
                      </dl>
                      {topSales > 0 && (
                        <div
                          role="progressbar"
                          aria-label="Sales value against the top seller"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round((agent.salesValue / topSales) * 100)}
                          className="mt-2 ml-auto h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className="h-full rounded-full bg-brand-1/70"
                            style={{ width: `${(agent.salesValue / topSales) * 100}%` }}
                          />
                        </div>
                      )}
                    </div>
                  }
                >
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
                </ListRow>
              ))}
            </RowList>
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title="No one to compare"
            description="No sales activity in this period."
          />
        )}
      </section>
      <p className="mt-3 text-xs text-muted-foreground">
        Won / leads = opportunities won in the selected period ÷ contacts created in that period and
        assigned to them. Won opportunities may belong to older contacts. Super administrators are
        excluded.
      </p>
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
  // One width for every figure, so each lines up under the same figure in the rows above.
  return (
    <div className="w-24">
      <dt className="text-[11.5px] text-muted-foreground">{label}</dt>
      <dd
        className={
          strong
            ? "text-[14px] font-semibold text-foreground"
            : tone === "collected"
              ? "text-[13px] font-medium text-emerald-700 dark:text-emerald-400"
              : "text-[13px] font-medium text-foreground"
        }
      >
        {value}
      </dd>
    </div>
  );
}
