"use client";

import { RefreshCw } from "lucide-react";
import { Timeline, TimelineVerb } from "@/components/common/timeline";
import { Panel } from "@/components/ui/panel";

/** Who ran Recalculate all, when, for which win dates and how many sales. */
export function CommissionRecalculationHistory({
  entries,
}: {
  entries: readonly { id: number; at: Date; by: string; from: string; to: string; sales: number }[];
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
                by <span className="font-medium text-foreground">{entry.by}</span>
              </>
            ),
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
