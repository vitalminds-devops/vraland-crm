import { describe, expect, it } from "vitest";
import { parseLeaderboardRank, rankLeaderboard } from "./leaderboard";

const person = (name: string, salesValue: number, collected: number, soldUnits: number) => ({
  name,
  salesValue,
  collected,
  soldUnits,
  closedDeals: 0,
});
const people = [person("a", 100, 50, 1), person("b", 300, 10, 1), person("c", 100, 90, 3)];
const names = (rows: { name: string }[]) => rows.map((row) => row.name);

describe("rankLeaderboard", () => {
  it("orders by the chosen figure, then the others", () => {
    expect(names(rankLeaderboard(people, "value"))).toEqual(["b", "c", "a"]);
    expect(names(rankLeaderboard(people, "collected"))).toEqual(["c", "a", "b"]);
    expect(names(rankLeaderboard(people, "units"))).toEqual(["c", "b", "a"]);
  });
});

describe("parseLeaderboardRank", () => {
  it("defaults to sales value and hides Collected without billing", () => {
    expect(parseLeaderboardRank(undefined, true)).toBe("value");
    expect(parseLeaderboardRank("units", true)).toBe("units");
    expect(parseLeaderboardRank("collected", true)).toBe("collected");
    expect(parseLeaderboardRank("collected", false)).toBe("value");
    expect(parseLeaderboardRank("bogus", true)).toBe("value");
  });
});
