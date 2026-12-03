import { CircleDollarSign, CircleX } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { Panel } from "@/components/ui/panel";
import { getLostAnalysis } from "@/features/deals/queries/deal.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { formatMoney } from "@/lib/utils/money";

type Row = { label: string; count: number; value: string };

export default async function LostPage() {
  await requirePagePermission("deals.view");
  const data = await getLostAnalysis();
  const total = Number(data.summary.count);
  return (
    <PageContainer>
      <PageHeader
        title="Lost opportunities"
        description="Why opportunities were lost."
        actions={<BackButton fallbackHref="/pipeline" label="Back to pipeline" />}
      />
      <StatStrip className="mt-6">
        <StatCard
          label="Lost opportunities"
          value={total.toLocaleString()}
          detail="Marked Lost, expired leads included."
          icon={CircleX}
        />
        <StatCard
          label="Value lost"
          value={formatMoney(data.summary.value) ?? "₱0"}
          detail="What those opportunities were worth."
          icon={CircleDollarSign}
        />
      </StatStrip>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Breakdown
          title="Top lost reasons"
          noun={["reason", "reasons"]}
          total={total}
          rows={data.reasons.map((v) => ({
            label: v.name || "No reason given",
            count: Number(v.count),
            value: v.value,
          }))}
        />
        <Breakdown
          title="Assigned to"
          noun={["person", "people"]}
          total={total}
          rows={data.agents.map((v) => ({
            label: v.firstName ? `${v.firstName} ${v.lastName ?? ""}`.trim() : "Unassigned",
            count: Number(v.count),
            value: v.value,
          }))}
        />
        <Breakdown
          title="Monthly trend"
          noun={["month", "months"]}
          total={total}
          rows={data.monthly.map((v) => ({
            label: monthLabel(v.month),
            count: Number(v.count),
            value: v.value,
          }))}
        />
      </div>
    </PageContainer>
  );
}

/** One breakdown as ranked rows, each with a bar for its share of all lost opportunities. */
function Breakdown({
  title,
  noun,
  total,
  rows,
}: {
  title: string;
  noun: [string, string];
  total: number;
  rows: Row[];
}) {
  return (
    <Panel
      title={title}
      meta={rows.length ? `${rows.length} ${rows.length === 1 ? noun[0] : noun[1]}` : undefined}
      flush
    >
      {rows.length ? (
        <ul className="divide-y divide-border/40">
          {rows.map((row, index) => {
            const share = total > 0 ? row.count / total : 0;
            return (
              <li key={index} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 font-medium break-words">{row.label}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    <span className="font-semibold text-foreground">{row.count}</span> lost ·{" "}
                    {formatMoney(row.value) ?? "₱0"}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${row.label}: ${Math.round(share * 100)}% of lost opportunities`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(share * 100)}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-brand-1/70"
                    style={{ width: `${share * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
          No lost opportunities.
        </p>
      )}
    </Panel>
  );
}

/** "2026-11" → "Nov 2026". */
function monthLabel(month: string | null): string {
  if (!month) return "No close date";
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
