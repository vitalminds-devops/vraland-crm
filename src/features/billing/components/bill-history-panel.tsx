"use client";

import { History } from "lucide-react";
import { Timeline, TimelineVerb } from "@/components/common/timeline";
import { Panel } from "@/components/ui/panel";
import { auditActionCopy } from "@/features/settings/lib/audit-labels";

/** Every change to the bill, its payments, schedule and files: what, when and who did it. */
export function BillHistoryPanel({
  entries,
}: {
  entries: readonly {
    id: number;
    action: string;
    what: string;
    name: string | null;
    changed: string[];
    at: Date;
    by: string;
  }[];
}) {
  return (
    <Panel title="History" meta={entries.length ? String(entries.length) : undefined} flush>
      {entries.length ? (
        <Timeline
          noun="changes"
          entries={entries.map((entry) => {
            const action = auditActionCopy(entry.action);
            return {
              id: entry.id,
              at: entry.at,
              icon: <History />,
              tone: action.tone,
              title: (
                <>
                  <TimelineVerb tone={action.tone}>{action.label}</TimelineVerb>{" "}
                  {entry.what.toLowerCase()}
                  {entry.name && <strong className="font-semibold"> {entry.name}</strong>}
                </>
              ),
              // Who is accountable for it, and what it touched.
              meta: (
                <>
                  by <span className="font-medium text-foreground">{entry.by}</span>
                  {entry.changed.length > 0 && (
                    <ul className="mt-0.5 space-y-0.5">
                      {entry.changed.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                </>
              ),
            };
          })}
        />
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">No changes yet.</p>
      )}
    </Panel>
  );
}
