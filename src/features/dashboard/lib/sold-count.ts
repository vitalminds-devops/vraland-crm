/** What the Properties panel counts as sold: reserved and sold units, or only sold ones. */
export type SoldCount = "all" | "won";

export const soldCounts: { id: SoldCount; label: string }[] = [
  { id: "all", label: "Reserved + sold" },
  { id: "won", label: "Won only" },
];

/** The choice from the address; anything else counts all. */
export const soldCount = (value: unknown): SoldCount => (value === "won" ? "won" : "all");

/** The unit and parking statuses that count as sold for the choice. */
export const soldStatuses = (count: SoldCount) =>
  count === "won" ? ["sold"] : ["deposit_paid", "sold"];
