/** What a billing export can be narrowed to: every bill, or one kind of bill line. */
export const billLineKinds = ["unit", "house_improvement", "parking"] as const;
export type BillLineKind = (typeof billLineKinds)[number];

export const billLineKindLabels: Record<BillLineKind, string> = {
  unit: "Units",
  house_improvement: "House improvement",
  parking: "Parking",
};

/** A bill section's kind: House improvement, parking (as the bill names it), else unit. */
export const billLineKind = (line: {
  houseImprovement: boolean;
  parking: boolean;
}): BillLineKind =>
  line.houseImprovement ? "house_improvement" : line.parking ? "parking" : "unit";

export const parseBillLineKind = (value: string | null) =>
  billLineKinds.find((kind) => kind === value);
