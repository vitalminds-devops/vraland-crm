"use client";

import { RefreshCw } from "lucide-react";
import { Timeline, TimelineVerb } from "@/components/common/timeline";
import { Panel } from "@/components/ui/panel";

const peso = (value: number) =>
  value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (value: number) =>
  Math.abs(value) < 0.005 ? "no change" : `${value > 0 ? "+" : "−"}${peso(Math.abs(value))}`;

/** Who ran Recalculate, when, for which win dates and why, with each sale's before and after. */
export function CommissionRecalculationHistory({
  entries,
}: {
  entries: readonly {
    id: number;
    at: Date;
    by: string;
    from: string;
    to: string;
    sales: number;
    reason: string | null;
    change: number;
    deals: readonly { dealId: string; dealCode: string; before: number; after: number }[];
  }[];
}) {
  return (
    <Panel
      title="Recalculation history"
      meta={entries.length ? String(entries.length) : undefined}
      flush
      className="mt-4"
    >
      {entries.length ? (
        <Timeline
          noun="recalculations"
          entries={entries.map((entry) => ({
            id: entry.id,
            at: entry.at,
            icon: <RefreshCw />,
            tone: "blue",
            title: (
              <>
                <TimelineVerb tone="blue">Recalculated</TimelineVerb> {entry.sales}{" "}
                {entry.sales === 1 ? "sale" : "sales"} won {entry.from} to {entry.to}
              </>
            ),
            meta: (
              <>
                by <span className="font-medium text-foreground">{entry.by}</span> ·{" "}
                {signed(entry.change)}
              </>
            ),
            note: entry.reason,
            children: entry.deals.length ? (
              <details className="mt-1 text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Show sales
                </summary>
                <ul className="mt-1.5 grid gap-0.5 tabular-nums">
                  {entry.deals.map((deal) => (
                    <li key={deal.dealId} className="flex flex-wrap gap-x-2">
                      <span className="font-medium">{deal.dealCode}</span>
                      <span className="text-muted-foreground">
                        {peso(deal.before)} → {peso(deal.after)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : undefined,
          }))}
        />
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          No recalculations yet.
        </p>
      )}
    </Panel>
  );
}
