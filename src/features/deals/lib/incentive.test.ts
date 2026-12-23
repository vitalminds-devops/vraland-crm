import { describe, expect, it } from "vitest";
import { incentiveFor, incentiveSummary } from "./incentive";

describe("incentiveFor", () => {
  it("pays a fixed amount on every sale", () => {
    expect(incentiveFor({ type: "fixed", amount: 5000, target: null }, 2_000_000, 3)).toBe(5000);
  });

  it("pays a percent of the sale, to the centavo", () => {
    expect(incentiveFor({ type: "percent", amount: 0.5, target: null }, 1_234_567, 1)).toBe(
      6172.84,
    );
  });

  it("pays a target bonus only on the win that reaches it", () => {
    const bonus = { type: "target", amount: 10_000, target: 3 };
    expect(incentiveFor(bonus, 1_000_000, 2)).toBe(0);
    expect(incentiveFor(bonus, 1_000_000, 3)).toBe(10_000);
    expect(incentiveFor(bonus, 1_000_000, 4)).toBe(0);
  });

  it("pays nothing without a type or amount", () => {
    expect(incentiveFor({ type: null, amount: 5000, target: null }, 1_000_000, 1)).toBe(0);
    expect(incentiveFor({ type: "fixed", amount: null, target: null }, 1_000_000, 1)).toBe(0);
  });
});

it("summarises each kind", () => {
  expect(incentiveSummary({ type: "fixed", amount: 5000, target: null })).toBe("₱5,000 per sale");
  expect(incentiveSummary({ type: "percent", amount: 1, target: null })).toBe("1% per sale");
  expect(incentiveSummary({ type: "target", amount: 10000, target: 5 })).toBe("₱10,000 at 5 sales");
  expect(incentiveSummary({ type: null, amount: null, target: null })).toBeNull();
});
