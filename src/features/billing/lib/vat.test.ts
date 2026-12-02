import { expect, it } from "vitest";
import { lineVat } from "./vat";

it("takes the rate of the unit price, to the centavo", () => {
  expect(lineVat("4800000.00", "12")).toBe(576000);
  expect(lineVat(1000.55, 12)).toBe(120.07);
  expect(lineVat("350000", "0.00")).toBe(0);
  expect(lineVat("350000", undefined)).toBe(0);
});
