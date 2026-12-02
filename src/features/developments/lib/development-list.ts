/**
 * The developments list's columns, shared by its header and each row (wide screens only). The
 * last column is fixed, so the header, whose last cell is empty, lines up with the rows' buttons.
 */
export const DEVELOPMENT_LIST_GRID =
  "lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_4rem_10rem] lg:items-center lg:gap-x-5";

/** The phase bar's steps, in order. Inactive is off the bar. */
const PHASES = ["planning", "pre_selling", "active", "completed"] as const;

export const PHASE_STEPS = PHASES.length;

/** How far a development has come: its step (0 when inactive) and the bar's colour. */
export function developmentPhase(status: string): {
  step: number;
  tone: "open" | "done" | "off";
} {
  const step = PHASES.indexOf(status as (typeof PHASES)[number]) + 1;
  if (!step) return { step: 0, tone: "off" };
  return { step, tone: step === PHASE_STEPS ? "done" : "open" };
}
