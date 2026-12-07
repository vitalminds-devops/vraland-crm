import { expect, it } from "vitest";
import { defaultVatRate, lineVat, vatRates } from "./vat";

it("takes the rate of the unit price, to the centavo", () => {
  expect(lineVat("4800000.00", "12")).toBe(576000);
  expect(lineVat(1000.55, 12)).toBe(120.07);
  expect(lineVat("350000", "0.00")).toBe(0);
  expect(lineVat("350000", undefined)).toBe(0);
});

it("lists each VAT rate once, leaving out lines without VAT", () => {
  expect(
    vatRates([{ vatRate: "1" }, { vatRate: "2.00" }, { vatRate: "1" }, { vatRate: "0" }]),
  ).toBe("1%, 2%");
  expect(vatRates([{ vatRate: "0" }, { vatRate: null }])).toBe("");
});

it("starts units from ₱3.6M and all parking at 12% VAT, cheaper units at none", () => {
  expect(defaultVatRate({ unitPrice: "3599999.99" })).toBe("0");
  expect(defaultVatRate({ unitPrice: "3600000" })).toBe("12");
  expect(defaultVatRate({ unitPrice: 4800000 })).toBe("12");
  expect(defaultVatRate({ unitPrice: "350000", parking: true })).toBe("12");
  expect(defaultVatRate({ unitPrice: "" })).toBe("0");
});
