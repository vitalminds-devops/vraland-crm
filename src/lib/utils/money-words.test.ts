import { expect, it } from "vitest";

import { amountInWords, numberInWords } from "./money-words";

it("writes whole numbers in capital words", () => {
  expect(numberInWords(0)).toBe("ZERO");
  expect(numberInWords(17)).toBe("SEVENTEEN");
  expect(numberInWords(30)).toBe("THIRTY");
  expect(numberInWords(1250)).toBe("ONE THOUSAND TWO HUNDRED FIFTY");
  expect(numberInWords(50_000_000)).toBe("FIFTY MILLION");
  expect(numberInWords(9_901_045)).toBe("NINE MILLION NINE HUNDRED ONE THOUSAND FORTY-FIVE");
});

it("adds centavos as a fraction", () => {
  expect(amountInWords("1500.50")).toBe("ONE THOUSAND FIVE HUNDRED AND 50/100");
  expect(amountInWords("20000.05")).toBe("TWENTY THOUSAND AND 05/100");
  expect(amountInWords(100)).toBe("ONE HUNDRED");
});
