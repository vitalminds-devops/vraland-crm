import { expect, it } from "vitest";
import { csvDate, csvMoney, csvPercent, csvTextResponse, limitNote } from "./csv";
import { csvCell } from "@/features/contacts/lib/contact-csv";

it("adds a note only when the export reached its cap", () => {
  expect(limitNote(9_999, 10_000)).toEqual([]);
  expect(limitNote(10_000, 10_000)[1][0]).toBe(
    "Only the first 10,000 rows were exported. Narrow the filters to export the rest.",
  );
});

it("writes money with thousands commas and two decimals, negatives left as numbers", () => {
  expect(csvMoney("2877500")).toBe("2,877,500.00");
  expect(csvMoney(403166.666)).toBe("403,166.67");
  expect(csvMoney(null)).toBeNull();
  expect(csvCell(csvMoney(-1234.5)!)).toBe('"-1,234.50"');
});

it("starts every export with a byte-order mark, so Excel reads · and ₱ correctly", async () => {
  const text = await csvTextResponse("Unit 1A · Tower 1", "x.csv").arrayBuffer();
  expect([...new Uint8Array(text).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
});

it("writes dates as people read them, instants on Manila's calendar", () => {
  expect(csvDate("2026-12-22")).toBe("Dec 22, 2026");
  // 4:30 PM UTC is already the next day in Manila.
  expect(csvDate(new Date("2026-12-22T16:30:00Z"))).toBe("Dec 23, 2026");
  expect(csvDate(null)).toBeNull();
});

it("writes percentages with a percent sign", () => {
  expect(csvPercent("45.00")).toBe("45%");
  expect(csvPercent(3.5)).toBe("3.5%");
  expect(csvPercent(null)).toBeNull();
});
