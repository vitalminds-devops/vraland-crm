import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { stageProgress } from "../lib/contact-list";

type Opportunity = {
  id: string;
  code: string;
  stage: string;
  kind: string;
  position: number;
  development: string | null;
  property: string | null;
  units: string | null;
};

const tone: Record<ReturnType<typeof stageProgress>["tone"], DotBadgeTone> = {
  lead: "brand",
  opportunity: "blue",
  open: "amber",
  won: "emerald",
  closed: "gray",
};

/** The contact's opportunities: each with its place, the units it bills and its stage. */
export function ContactOpportunitiesPanel({ opportunities }: { opportunities: Opportunity[] }) {
  return (
    <Panel title="Opportunities" meta={String(opportunities.length)} flush>
      {opportunities.length ? (
        <ul className="divide-y divide-border/40 text-[13px]">
          {opportunities.map((opportunity) => {
            const progress = stageProgress(opportunity);
            const place = [opportunity.development, opportunity.property]
              .filter((part, index, all) => part && all.indexOf(part) === index)
              .join(", ");
            // "Unit 1A · Tower 1 · Fairfield Heights + Unit 1B · …" → "Unit 1A + Unit 1B": the
            // place is already on the line above.
            const units = opportunity.units
              ?.split(" + ")
              .map((unit) =>
                unit
                  .split(" · ")
                  .filter(
                    (part, index) =>
                      index === 0 ||
                      (part !== opportunity.development && part !== opportunity.property),
                  )
                  .join(" · "),
              )
              .join(" + ");
            return (
              <li key={opportunity.id}>
                <Link
                  href={`/deals/${opportunity.id}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium tabular-nums">
                      {opportunity.code}
                      {place && (
                        <span className="font-normal text-muted-foreground"> · {place}</span>
                      )}
                    </p>
                    <p
                      className="mt-0.5 truncate text-muted-foreground"
                      title={opportunity.units ?? undefined}
                    >
                      {units || "No units yet"}
                    </p>
                  </div>
                  <DotBadge tone={tone[progress.tone]} className="shrink-0">
                    {progress.outcome && progress.tone !== "won" ? progress.outcome : progress.name}
                  </DotBadge>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          No opportunity yet.
        </p>
      )}
    </Panel>
  );
}
