import { expect, it } from "vitest";
import { csvMoney, csvTextResponse, limitNote } from "./csv";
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
