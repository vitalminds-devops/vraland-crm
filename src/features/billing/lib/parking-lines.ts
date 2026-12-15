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

/** What a sale's items are called: parking alone is "Parking", never "Unit". */
export const soldHeading = (hasUnits: boolean, hasParking: boolean, many: boolean) =>
  hasUnits && hasParking ? "Units & parking" : hasParking ? "Parking" : many ? "Units" : "Unit";
