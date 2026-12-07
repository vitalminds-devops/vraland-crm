import { expect, it } from "vitest";
import { dashboardPeriod, dashboardPeriods, periodName, periodStart } from "./period";

// 7 December 2026, 01:00 in Manila, which is still 6 December in UTC.
const now = new Date("2026-12-06T17:00:00Z");

it("starts the month, the year or a chosen year in Manila time", () => {
  expect(periodStart("month", now).toISOString()).toBe("2026-11-30T16:00:00.000Z");
  expect(periodStart("year", now).toISOString()).toBe("2025-12-31T16:00:00.000Z");
  expect(periodStart("year", now, -1).toISOString()).toBe("2024-12-31T16:00:00.000Z");
  expect(periodStart(2026, now, 1).toISOString()).toBe("2026-12-31T16:00:00.000Z");
});

it("names the period", () => {
  expect([periodName("month", now), periodName("month", now, -1)]).toEqual([
    "December",
    "November",
  ]);
  expect([periodName("year", now), periodName(2026, now, -1)]).toEqual(["2026", "2025"]);
});

it("offers each year from 2026 to this one, and reads anything else as this month", () => {
  expect(dashboardPeriods(now).map((option) => option.id)).toEqual(["month", "year", "2026"]);
  const later = new Date("2028-03-01T00:00:00Z");
  expect(dashboardPeriods(later).map((option) => option.id)).toEqual([
    "month",
    "year",
    "2026",
    "2027",
    "2028",
  ]);
  expect(dashboardPeriod("2026", now)).toBe(2026);
  expect(dashboardPeriod("2027", now)).toBe("month"); // not yet
  expect(dashboardPeriod("2025", now)).toBe("month"); // before the records
  expect([dashboardPeriod("year", now), dashboardPeriod(undefined, now)]).toEqual([
    "year",
    "month",
  ]);
});
