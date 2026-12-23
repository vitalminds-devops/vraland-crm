export const leaderboardRanks = ["value", "collected", "units"] as const;
export type LeaderboardRank = (typeof leaderboardRanks)[number];

export const leaderboardRankLabels: Record<LeaderboardRank, string> = {
  value: "Sales value",
  collected: "Collected",
  units: "Units",
};

/** The `?rank=` choice, or sales value. Collected needs View billing. */
export function parseLeaderboardRank(value: unknown, canSeeBilling: boolean): LeaderboardRank {
  const rank = leaderboardRanks.find((item) => item === value) ?? "value";
  return rank === "collected" && !canSeeBilling ? "value" : rank;
}

type Ranked = {
  salesValue: number;
  collected: number | null;
  soldUnits: number;
  closedDeals: number;
};

/** People ordered by the chosen figure, highest first; the other figures break ties. */
export function rankLeaderboard<T extends Ranked>(
  people: readonly T[],
  rank: LeaderboardRank,
): T[] {
  const figures: Record<LeaderboardRank, (person: T) => number> = {
    value: (person) => person.salesValue,
    collected: (person) => person.collected ?? 0,
    units: (person) => person.soldUnits,
  };
  const order = [rank, ...leaderboardRanks.filter((item) => item !== rank)];
  return [...people].sort(
    (a, b) =>
      order.reduce((diff, key) => diff || figures[key](b) - figures[key](a), 0) ||
      b.closedDeals - a.closedDeals,
  );
}
