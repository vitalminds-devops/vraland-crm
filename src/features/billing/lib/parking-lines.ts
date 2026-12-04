import { toCents } from "@/lib/utils/money";

/** A floor named "Parking" holds parking, even where its spaces were added as units. */
export const isParkingFloor = (label: string | null | undefined) => /parking/i.test(label ?? "");

/**
 * Whether a bill line bills parking: a parking slot, a unit on a floor named Parking, or (on bills
 * from before lines named what they bill) a line labelled "Parking".
 */
export function isParkingLine(line: {
  unitLabel: string;
  unitId?: string | null;
  parkingSlotId?: string | null;
  floor?: string | null;
}): boolean {
  if (line.parkingSlotId) return true;
  return line.unitId ? isParkingFloor(line.floor) : /^Parking\b/.test(line.unitLabel);
}

/**
 * A bill's lines split into units and parking, with each part's total in cents. The bill, the
 * opportunity and the CTS all split by this, so their unit and parking amounts agree.
 */
export function splitLines<T extends { unitPrice: string; parking?: boolean }>(
  lines: readonly T[],
) {
  const units = lines.filter((line) => !line.parking);
  const parking = lines.filter((line) => line.parking);
  const total = (part: readonly T[]) =>
    part.reduce((sum, line) => sum + (toCents(line.unitPrice) ?? 0), 0);
  return { units, parking, unitsTotal: total(units), parkingTotal: total(parking) };
}

/**
 * Each scheduled payment split into its units and parking parts, in cents, by their share of the
 * billed price (units at ₱9M of ₱12M pay ¾ of every payment). Rounding goes to the last payment,
 * so each part adds up exactly. The bill's schedule and the CTS both split this way.
 */
export function splitSchedule(
  rows: readonly { amount: string }[],
  lines: readonly { unitPrice: string; parking?: boolean }[],
): { units: number; parking: number }[] {
  const { unitsTotal, parkingTotal } = splitLines(lines);
  const all = unitsTotal + parkingTotal;
  const share = all ? unitsTotal / all : 1;
  const cents = rows.map((row) => toCents(row.amount) ?? 0);
  const units = cents.map((amount) => Math.round(amount * share));
  const unitsDue = Math.round(cents.reduce((sum, amount) => sum + amount, 0) * share);
  if (units.length)
    units[units.length - 1] += unitsDue - units.reduce((sum, part) => sum + part, 0);
  return cents.map((amount, index) => ({ units: units[index], parking: amount - units[index] }));
}
