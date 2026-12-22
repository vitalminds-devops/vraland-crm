import { isParkingLine } from "./parking-lines";

/** What a billing export can be narrowed to: every bill, or one kind of bill line. */
export const billLineKinds = ["unit", "house_improvement", "parking"] as const;
export type BillLineKind = (typeof billLineKinds)[number];

export const billLineKindLabels: Record<BillLineKind, string> = {
  unit: "Units",
  house_improvement: "House improvement",
  parking: "Parking",
};

/** A bill line's kind: House improvement, parking (a slot, or a unit on a Parking floor), else unit. */
export function billLineKind(line: {
  houseImprovement: boolean;
  unitLabel: string;
  unitId: string | null;
  parkingSlotId: string | null;
  floor: string | null;
}): BillLineKind {
  if (line.houseImprovement) return "house_improvement";
  return isParkingLine(line) ? "parking" : "unit";
}

export const parseBillLineKind = (value: string | null) =>
  billLineKinds.find((kind) => kind === value);
