import { expect, it } from "vitest";
import { paidShare, sumAmounts } from "./format";

it("rounds the paid share down so an unfinished bill never shows 100%", () => {
  expect(paidShare("999", 1000)).toBe("99.9%");
  expect(paidShare("999.99", 1000)).toBe("99.9%");
  expect(paidShare("1000", 1000)).toBe("100%");
  expect(paidShare("1200", 1000)).toBe("100%");
  expect(paidShare("10", 0)).toBe("0%");
});

it("sums amounts in centavos without drift", () => {
  expect(sumAmounts(["0.1", "0.2", null])).toBe(0.3);
  expect(sumAmounts([])).toBe(0);
});
