import { startOfManilaMonth, startOfManilaYear } from "@/lib/utils/manila-time";

/** The first year the dashboard offers: the CRM's records start in it. */
export const FIRST_YEAR = 2026;

/**
 * What the dashboard's period figures count: this month so far, this year so far, or one whole
 * calendar year.
 */
export type DashboardPeriod = "month" | "year" | number;

const manilaYear = (now: Date) => startOfManilaYear(now, 1).getUTCFullYear();

/** The picker's choices: the two running periods, then each year from 2026 to this one. */
export function dashboardPeriods(now: Date): { id: string; label: string }[] {
  const years = Array.from({ length: Math.max(0, manilaYear(now) - FIRST_YEAR + 1) }, (_, index) =>
    String(FIRST_YEAR + index),
  );
  return [
    { id: "month", label: "Month to date" },
    { id: "year", label: "Year to date" },
    ...years.map((year) => ({ id: year, label: year })),
  ];
}

/** The period from the address; anything it doesn't offer is this month. */
export function dashboardPeriod(value: unknown, now: Date): DashboardPeriod {
  if (value === "year") return "year";
  const year = typeof value === "string" && /^\d{4}$/.test(value) ? Number(value) : NaN;
  return year >= FIRST_YEAR && year <= manilaYear(now) ? year : "month";
}

/** The instant the period starts, `offset` periods later, in Manila time. */
export function periodStart(period: DashboardPeriod, now: Date, offset = 0) {
  if (period === "month") return startOfManilaMonth(now, offset);
  // A year's middle stands for the year, whatever the time zone.
  return startOfManilaYear(period === "year" ? now : new Date(Date.UTC(period, 6, 1)), offset);
}

/** A period's name: "December" or "2026", `offset` periods from it. */
export const periodName = (period: DashboardPeriod, now: Date, offset = 0) =>
  new Intl.DateTimeFormat("en-GB", {
    ...(period === "month" ? { month: "long" } : { year: "numeric" }),
    timeZone: "Asia/Manila",
  }).format(periodStart(period, now, offset));
