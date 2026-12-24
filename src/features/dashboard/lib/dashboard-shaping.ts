import { format, parseISO } from "date-fns";

import { manilaDate, startOfManilaMonth } from "@/lib/utils/manila-time";
import { periodName, type DashboardPeriod } from "./period";

/** The most months Sales by month draws before this one. */
const MAX_MONTHS_BACK = 23;

/** Sold and paid over every month, for the totals above the chart however far back it draws. */
export function revenueTotals(closed: readonly { value: unknown; paid?: unknown }[]) {
  return {
    sold: closed.reduce((sum, row) => sum + Number(row.value ?? 0), 0),
    paid: closed.reduce((sum, row) => sum + Number(row.paid ?? 0), 0),
  };
}

/** The most tasks and viewings This week lists. */
export const AGENDA_LIMIT = 8;

const priorityRank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Overdue first, then the soonest due, then the most urgent; at most `limit` items. */
export function rankPriorities<T extends { dueAt: Date | null; priority: string | null }>(
  items: T[],
  now: Date,
  limit = AGENDA_LIMIT,
): T[] {
  const overdue = (item: T) => (item.dueAt && item.dueAt < now ? 0 : 1);
  const due = (item: T) => item.dueAt?.getTime() ?? Infinity;
  const rank = (item: T) => priorityRank[item.priority ?? ""] ?? 4;
  return [...items]
    .sort((a, b) => overdue(a) - overdue(b) || due(a) - due(b) || rank(a) - rank(b))
    .slice(0, limit);
}

/**
 * Closed sales and forecast month by month: from the first month with a sale (at least the 5
 * months before this one, at most 23), through this month, to the 5 after.
 */
export function revenueSeries(
  closed: { month: string; value: unknown; paid?: unknown }[],
  forecast: { month: string; value: unknown }[],
  now: Date,
) {
  const byMonth = (rows: { month: string; value: unknown }[]) =>
    new Map(rows.map((row) => [String(row.month).slice(0, 7), Number(row.value ?? 0)]));
  const closedByMonth = byMonth(closed);
  const forecastByMonth = byMonth(forecast);
  const paidByMonth = byMonth(closed.map((row) => ({ month: row.month, value: row.paid })));
  const thisMonth = manilaDate(startOfManilaMonth(now, 0)).slice(0, 7);
  const first = [...closedByMonth.keys()].filter((key) => key <= thisMonth).sort()[0];
  // Months back to the first sale: whole years and months between the two keys.
  const back = first
    ? (Number(thisMonth.slice(0, 4)) - Number(first.slice(0, 4))) * 12 +
      (Number(thisMonth.slice(5)) - Number(first.slice(5)))
    : 0;
  // Bars stay readable: at most two years back; the all-time totals still count every month.
  const before = Math.min(MAX_MONTHS_BACK, Math.max(5, back));
  return Array.from({ length: before + 6 }, (_, index) => {
    const key = manilaDate(startOfManilaMonth(now, index - before)).slice(0, 7);
    return {
      month: format(parseISO(`${key}-01`), "MMM yy"),
      closedSales: closedByMonth.get(key) ?? 0,
      // Paid so far on the sales of that month.
      paid: paidByMonth.get(key) ?? 0,
      forecast: forecastByMonth.get(key) ?? 0,
    };
  });
}

export type ClosedPeriod = { label: string; won: number; lost: number; value: number };

/**
 * The Pipeline panel: open opportunities per open stage (closed stages left out), and won and
 * lost for this period (month or year), the one before and all time, each named for its switch.
 */
export function pipelineSummary(
  stages: { name: string; value: number; closed: boolean }[],
  closed:
    | {
        wonMonth: number;
        lostMonth: number;
        valueMonth: string;
        wonLast: number;
        lostLast: number;
        valueLast: string;
        wonAll: number;
        lostAll: number;
        valueAll: string;
      }
    | undefined,
  now: Date,
  period: DashboardPeriod = "month",
) {
  const month = (offset: number) => periodName(period, now, offset);
  const c = closed ?? {
    wonMonth: 0,
    lostMonth: 0,
    valueMonth: "0",
    wonLast: 0,
    lostLast: 0,
    valueLast: "0",
    wonAll: 0,
    lostAll: 0,
    valueAll: "0",
  };
  return {
    open: stages.filter((stage) => !stage.closed).map(({ name, value }) => ({ name, value })),
    periods: [
      { label: month(0), won: c.wonMonth, lost: c.lostMonth, value: Number(c.valueMonth) },
      { label: month(-1), won: c.wonLast, lost: c.lostLast, value: Number(c.valueLast) },
      { label: "All time", won: c.wonAll, lost: c.lostAll, value: Number(c.valueAll) },
    ] satisfies ClosedPeriod[],
  };
}

/** The top of a money axis: the largest value rounded up to 1, 2 or 5 of its power of ten. */
export function chartTop(max: number): number {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * power >= max) ?? 10;
  return step * power;
}
