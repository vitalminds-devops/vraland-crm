import { ArrowLeft, ArrowRight, Flag, Trophy, X } from "lucide-react";
import type { ReactNode } from "react";
import { Timeline, TimelineVerb, type TimelineTone } from "@/components/common/timeline";
import { timelineDay, timelineTime } from "@/lib/utils/timeline";
import {
  stageMove,
  timeInPreviousStage,
  type StageChangeRow,
  type StageMove,
} from "../lib/stage-history";

export type StageChange = StageChangeRow & {
  id: string;
  /** Who moved it; "System" when no one did. */
  by: string;
  note: string | null;
};

const moves: Record<
  StageMove,
  { verb: string; joiner: string; tone: TimelineTone; icon: ReactNode }
> = {
  start: { verb: "Started", joiner: "in", tone: "blue", icon: <Flag /> },
  forward: { verb: "Moved forward", joiner: "to", tone: "green", icon: <ArrowRight /> },
  back: { verb: "Moved back", joiner: "to", tone: "amber", icon: <ArrowLeft /> },
  won: { verb: "Won", joiner: "at", tone: "green", icon: <Trophy /> },
  lost: { verb: "Lost", joiner: "", tone: "red", icon: <X /> },
};

/** "CTS Signed - Won" → "CTS Signed": the verb already says it was won. */
const withoutOutcome = (name: string) =>
  name.replace(/\s*[-–—·]\s*(won|lost|cancelled)\s*$/i, "").trim() || name;

/** An opportunity's stage changes, newest first: where it stands now, then each move on a timeline. */
export function StageHistory({
  currentStage,
  changes,
  limit,
}: {
  currentStage: string;
  changes: StageChange[];
  /** Show only the newest few moves; the header still counts them all. */
  limit?: number;
}) {
  const kinds = changes.map(stageMove);
  const lasted = timeInPreviousStage(changes);
  const movedBack = kinds.filter((kind) => kind === "back").length;
  const latest = changes[0];

  return (
    <>
      <h2 className="sr-only">Stage history</h2>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-border/40 px-4 py-3">
        <div>
          <p className="text-[12.5px] text-muted-foreground">Current stage</p>
          <p className="text-[18px] leading-tight font-semibold">{currentStage}</p>
        </div>
        <div className="text-[12.5px] text-muted-foreground tabular-nums sm:text-right">
          {latest && (
            <p>
              Since {timelineDay(latest.changedAt)}, {timelineTime(latest.changedAt)}
            </p>
          )}
          <p>
            {changes.length} {changes.length === 1 ? "change" : "changes"}
            {movedBack > 0 && ` · ${movedBack} moved back`}
          </p>
        </div>
      </div>
      <Timeline
        noun={changes.length === 1 ? "change" : "changes"}
        entries={changes.slice(0, limit).map((change, index) => {
          const move = moves[kinds[index]];
          return {
            id: change.id,
            at: change.changedAt,
            icon: move.icon,
            tone: move.tone,
            title: (
              <>
                <TimelineVerb tone={move.tone}>{move.verb}</TimelineVerb>
                {/* A closed stage's own name ("Closed - Lost") only repeats the verb. */}
                {move.joiner && (
                  <>
                    {" "}
                    {move.joiner}{" "}
                    <strong className="font-semibold">{withoutOutcome(change.toName)}</strong>
                  </>
                )}
              </>
            ),
            meta: [
              `by ${change.by}`,
              lasted[index] && `was in ${change.fromName} for ${lasted[index]}`,
            ]
              .filter(Boolean)
              .join(" · "),
            note: change.note,
          };
        })}
      />
    </>
  );
}
