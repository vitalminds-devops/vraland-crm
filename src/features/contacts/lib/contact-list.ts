/**
 * The contacts list's columns, shared by its header and each row (wide screens only). The last
 * column is fixed, so the header, whose last cell is empty, lines up with the rows' buttons.
 */
export const CONTACT_LIST_GRID =
  "lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_6rem_13rem] lg:items-center lg:gap-x-5";

/** The stage bar's segments: Leads, Opportunity, Reservation, then Won. */
export const STAGE_SEGMENTS = 4;

export type StageProgress = {
  /** How many segments are lit. */
  filled: number;
  /** Leads is the logo's blue, Opportunity dark blue, later open stages amber. */
  tone: "lead" | "opportunity" | "open" | "won" | "closed";
  /** The stage's name without its outcome ("CTS Signed - Won" → "CTS Signed"). */
  name: string;
  outcome: "Won" | "Lost" | "Cancelled" | null;
};

const clamp = (value: number, max: number) => Math.max(1, Math.min(max, Math.round(value)));

/**
 * How far an opportunity has come, for the stage bar. Every contact starts in Leads, so Leads
 * lights the first segment, Opportunity two and Reservation three; Won lights all four. A lost or
 * cancelled one lights as far as it got before it closed, and names its outcome.
 */
export function stageProgress(opportunity: {
  stage: string;
  kind: string;
  position: number;
  reached?: number | null;
}): StageProgress {
  const { stage, kind } = opportunity;
  const name = stage.replace(/\s*[-–—·]\s*(won|lost|cancelled)\s*$/i, "").trim() || stage;
  if (kind === "won") return { filled: STAGE_SEGMENTS, tone: "won", name, outcome: "Won" };
  if (kind === "lost" || kind === "cancelled")
    return {
      filled: clamp(Number(opportunity.reached ?? 1), STAGE_SEGMENTS),
      tone: "closed",
      name,
      outcome: kind === "lost" ? "Lost" : "Cancelled",
    };
  // Open stages stop short of the Won segment, however many custom stages an organization has.
  const filled = clamp(Number(opportunity.position), STAGE_SEGMENTS - 1);
  return {
    filled,
    tone: filled === 1 ? "lead" : filled === 2 ? "opportunity" : "open",
    name,
    outcome: null,
  };
}

/** Where each lit segment count leaves an opportunity: "Lost at reservation". */
const SEGMENT_NAMES = ["leads", "opportunity", "reservation", "won"] as const;
export const segmentName = (filled: number) =>
  SEGMENT_NAMES[Math.max(0, Math.min(SEGMENT_NAMES.length, filled) - 1)];

type Summarised = { kind: string; position: number; reached?: number | null };

/**
 * A contact's opportunities as the stage column shows them. Live ones each get a bar, the first
 * noting the closed ones ("+1 lost"); with none live, one closed bar stands for them all ("2
 * deals"), the one that got furthest.
 */
export function stageRows<T extends Summarised>(
  opportunities: readonly T[],
): { opportunity: T; note: string | null }[] {
  const closed = opportunities.filter((o) => o.kind === "lost" || o.kind === "cancelled");
  const live = opportunities.filter((o) => !closed.includes(o));
  const outcome = closed.every((o) => o.kind === "lost")
    ? "lost"
    : closed.every((o) => o.kind === "cancelled")
      ? "cancelled"
      : "closed";
  if (live.length)
    return live.map((opportunity, index) => ({
      opportunity,
      note: index === 0 && closed.length ? `+${closed.length} ${outcome}` : null,
    }));
  if (!closed.length) return [];
  const furthest = [...closed].sort(
    (a, b) => Number(b.reached ?? b.position) - Number(a.reached ?? a.position),
  )[0];
  return [{ opportunity: furthest, note: closed.length > 1 ? `${closed.length} deals` : null }];
}

/** "25 Nov 26": short enough for the Added column. */
export function shortDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Manila",
  }).format(date);
}
