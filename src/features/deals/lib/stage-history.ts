import { durationLabel } from "@/lib/utils/timeline";

export type StageMove = "start" | "forward" | "back" | "won" | "lost";

export type StageChangeRow = {
  fromName: string | null;
  fromPosition: number | null;
  toName: string;
  toPosition: number;
  toIsWon: boolean;
  toIsLost: boolean;
  changedAt: Date | string;
};

/** Which way a change went: into Won or a closed stage, or forward or back along the pipeline. */
export function stageMove(change: StageChangeRow): StageMove {
  if (change.toIsWon) return "won";
  if (change.toIsLost) return "lost";
  if (change.fromPosition === null) return "start";
  return change.toPosition < change.fromPosition ? "back" : "forward";
}

/**
 * How long the opportunity sat in the stage each change left, newest first: the time since the
 * change before it. The oldest change has nothing before it, so null.
 */
export function timeInPreviousStage(changes: readonly StageChangeRow[]): (string | null)[] {
  return changes.map((change, index) => {
    const before = changes[index + 1];
    if (!before || !change.fromName) return null;
    return durationLabel(
      new Date(change.changedAt).getTime() - new Date(before.changedAt).getTime(),
    );
  });
}
