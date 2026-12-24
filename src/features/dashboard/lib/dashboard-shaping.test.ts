import { expect, it } from "vitest";

import { chartTop, rankPriorities, revenueSeries, revenueTotals } from "./dashboard-shaping";

const now = new Date("2026-11-10T04:00:00Z");
const at = (iso: string | null) => (iso ? new Date(iso) : null);
const item = (id: string, dueAt: string | null, priority: string | null) => ({
  id,
  dueAt: at(dueAt),
  priority,
});

it("puts overdue work first, then the soonest due, then the most urgent", () => {
  const ranked = rankPriorities(
    [
      item("later", "2026-11-12T00:00:00Z", "urgent"),
      item("undated", null, "urgent"),
      item("overdue-low", "2026-11-01T00:00:00Z", "low"),
      item("soon-low", "2026-11-11T00:00:00Z", "low"),
      item("soon-high", "2026-11-11T00:00:00Z", "high"),
      item("overdue-older", "2026-10-01T00:00:00Z", "medium"),
    ],
    now,
  );
  expect(ranked.map((row) => row.id)).toEqual([
    "overdue-older",
    "overdue-low",
    "soon-high",
    "soon-low",
    "later",
    "undated",
  ]);
});

it("keeps at most the limit and treats unknown priorities as least urgent", () => {
  const ranked = rankPriorities(
    [item("odd", null, "whenever"), item("none", null, null), item("low", null, "low")],
    now,
    2,
  );
  expect(ranked.map((row) => row.id)).toEqual(["low", "odd"]);
});

it("lines up 11 months around this one, filling gaps with zero", () => {
  const series = revenueSeries(
    [{ month: "2026-10-01", value: "1500000", paid: "300000" }],
    [{ month: "2027-01-01", value: 2000000 }],
    now,
  );
  expect(series).toHaveLength(11);
  expect(series[0].month).toBe("Jun 26");
  expect(series[5]).toEqual({ month: "Nov 26", closedSales: 0, paid: 0, forecast: 0 });
  expect(series[4]).toEqual({ month: "Oct 26", closedSales: 1500000, paid: 300000, forecast: 0 });
  expect(series[7]).toEqual({ month: "Jan 27", closedSales: 0, paid: 0, forecast: 2000000 });
});

it("rounds the money axis up to a tidy top", () => {
  expect(chartTop(100_100_000)).toBe(120_000_000);
  expect(chartTop(4_200_000)).toBe(5_000_000);
  expect(chartTop(3_000_000)).toBe(3_000_000);
  expect(chartTop(0)).toBe(1);
});

it("reaches back to the first sale, at most two years, and keeps five months ahead", () => {
  const series = revenueSeries([{ month: "2024-01-01", value: "100" }], [], now);
  // 23 months before this one, this month, then 5 ahead.
  expect(series).toHaveLength(29);
  expect(series.at(-6)?.month).toBe("Nov 26");
  const totals = revenueTotals([
    { value: "100", paid: "10" },
    { value: "50", paid: null },
  ]);
  expect(totals).toEqual({ sold: 150, paid: 10 });
});
