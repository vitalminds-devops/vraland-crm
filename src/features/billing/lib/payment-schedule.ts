import { toAmount, toCents } from "@/lib/utils/money";

/** One due payment on a bill's schedule; dates are `yyyy-MM-dd`. */
export type ScheduleRow = { label: string; dueOn: string; amount: string };
export type ScheduleStatus = "paid" | "partial" | "overdue" | "upcoming";

/** Twenty-five years of months, with room for the reservation and a final balance. */
export const MAX_SCHEDULE_ROWS = 302;

/** The same day `months` later, or that month's last day when it is shorter (Jan 31 → Feb 28). */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Every row re-dated one month apart, the first on `firstDue`; labels and amounts stay. */
export function monthlyDates<T extends { dueOn: string }>(
  rows: readonly T[],
  firstDue: string,
): T[] {
  return rows.map((row, index) => ({ ...row, dueOn: addMonths(firstDue, index) }));
}

const amount = (cents: number) => toAmount(cents / 100);

/**
 * The schedule a bill starts with: the reservation fee on `startOn`, then the monthly amortization
 * each month after until the total is covered, the last month taking what is left. Reservation
 * reduces the remaining balance; every monthly installment starts at the full monthly amount.
 * Without a monthly amount, or past
 * the row limit, the rest is one Balance row.
 */
export function defaultSchedule(input: {
  total: string | null;
  reservationFee: string | null;
  monthlyAmortization: string | null;
  startOn: string;
  /** A fixed monthly term; the remaining amount follows as Balance. */
  months?: number;
}): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  let left = toCents(input.total) ?? 0;
  const fee = Math.min(left, toCents(input.reservationFee) ?? 0);
  if (fee > 0) rows.push({ label: "Reservation", dueOn: input.startOn, amount: amount(fee) });
  left -= fee;
  const monthly = toCents(input.monthlyAmortization) ?? 0;
  let months = 0;
  while (
    monthly > 0 &&
    left > 0 &&
    months < (input.months ?? MAX_SCHEDULE_ROWS) &&
    rows.length < MAX_SCHEDULE_ROWS - 1
  ) {
    months += 1;
    const due = Math.min(monthly, left);
    left -= due;
    rows.push({
      label: `Month ${months}`,
      dueOn: addMonths(input.startOn, months),
      amount: amount(due),
    });
  }
  if (left > 0)
    rows.push({
      label: "Balance",
      dueOn: addMonths(input.startOn, months + 1),
      amount: amount(left),
    });
  return rows;
}

/**
 * Each row's status, applying what was paid to the earliest rows first. A row not fully covered
 * is overdue once its due date (before `today`) has passed.
 */
export function scheduleStatuses(
  rows: readonly Pick<ScheduleRow, "dueOn" | "amount">[],
  paid: string | number,
  today: string,
): ScheduleStatus[] {
  let left = toCents(paid);
  return rows.map((row) => {
    const due = toCents(row.amount);
    const covered = Math.min(left, due);
    left -= covered;
    if (covered >= due) return "paid";
    if (row.dueOn < today) return "overdue";
    return covered > 0 ? "partial" : "upcoming";
  });
}

/** The rows' amounts added up in centavos, to compare with the bill total. */
export const scheduleCents = (rows: readonly Pick<ScheduleRow, "amount">[]) =>
  rows.reduce((sum, row) => sum + (toCents(row.amount) ?? 0), 0);

/**
 * The schedule row a payment pays: the first one not yet covered by what was paid before it
 * (`paidBefore`, in cents), as payments fill a schedule from its earliest row. Null past the end.
 */
export function rowPaidBy<T extends Pick<ScheduleRow, "amount">>(
  rows: readonly T[],
  paidBefore: number,
): T | null {
  let covered = 0;
  for (const row of rows) {
    covered += toCents(row.amount) ?? 0;
    if (paidBefore < covered) return row;
  }
  return null;
}

/** Where a row sits when schedules are merged: the reservation, then the months in order, then the rest. */
const rowOrder = (label: string) =>
  label === "Reservation"
    ? 0
    : /^Month (\d+)$/.test(label)
      ? Number(label.slice(6))
      : label === "Balance"
        ? Number.MAX_SAFE_INTEGER
        : Number.MAX_SAFE_INTEGER - 1;

/**
 * Several lines' schedules as one (a unit and its House improvement, on one computation sheet):
 * rows of the same name add up (Reservation with Reservation, Month 3 with Month 3), each dated
 * by the earliest of them, except the Balance, dated by the latest (after the last month).
 */
export function mergeSchedules(schedules: readonly (readonly ScheduleRow[])[]): ScheduleRow[] {
  const merged = new Map<string, ScheduleRow>();
  for (const row of schedules.flat()) {
    const seen = merged.get(row.label);
    merged.set(
      row.label,
      seen
        ? {
            label: row.label,
            // The Balance falls due last, after every month; other rows by their earliest date.
            dueOn:
              row.label === "Balance"
                ? seen.dueOn > row.dueOn
                  ? seen.dueOn
                  : row.dueOn
                : seen.dueOn < row.dueOn
                  ? seen.dueOn
                  : row.dueOn,
            amount: toAmount(((toCents(seen.amount) ?? 0) + (toCents(row.amount) ?? 0)) / 100),
          }
        : { ...row },
    );
  }
  return [...merged.values()].sort(
    (a, b) => rowOrder(a.label) - rowOrder(b.label) || a.dueOn.localeCompare(b.dueOn),
  );
}

/**
 * A line with no monthly payments (say, a House improvement sold with its unit) pays its Balance
 * together with the unit's: dated as the unit's Balance (else its last payment) when that comes
 * later. A schedule with months of its own is left as it is.
 */
export function withUnitBalanceDate(
  rows: readonly ScheduleRow[],
  unitRows: readonly ScheduleRow[],
): ScheduleRow[] {
  const monthly = rows.some((row) => row.label !== "Reservation" && row.label !== "Balance");
  const last = unitRows.findLast((row) => row.label === "Balance") ?? unitRows.at(-1);
  if (monthly || !last) return [...rows];
  return rows.map((row) =>
    row.label === "Balance" && last.dueOn > row.dueOn ? { ...row, dueOn: last.dueOn } : row,
  );
}

/**
 * What is still owed on each part of a schedule, in pesos: the reservation, the monthly
 * downpayment and the final Balance. Payments fill the earliest rows first, as the schedule shows.
 */
export function scheduleBalances(
  rows: readonly Pick<ScheduleRow, "label" | "amount">[],
  paid: string | number,
): { reservation: number; downpayment: number; balance: number; months: number[] } {
  let left = toCents(paid) ?? 0;
  const owed = { reservation: 0, downpayment: 0, balance: 0 };
  // What is left on each monthly payment, in schedule order (Month 1 first).
  const months: number[] = [];
  for (const row of rows) {
    const due = toCents(row.amount) ?? 0;
    const covered = Math.min(left, due);
    left -= covered;
    const part =
      row.label === "Reservation"
        ? "reservation"
        : row.label === "Balance"
          ? "balance"
          : "downpayment";
    owed[part] += due - covered;
    if (part === "downpayment") months.push((due - covered) / 100);
  }
  return {
    reservation: owed.reservation / 100,
    downpayment: owed.downpayment / 100,
    balance: owed.balance / 100,
    months,
  };
}

/** A monthly payment that spreads what is left after the reservation evenly; "" when nothing is left. */
export function evenMonthly(totalCents: number, reservationCents: number, months: number): string {
  const left = totalCents - reservationCents;
  return left > 0 && months > 0 ? (Math.ceil(left / months) / 100).toFixed(2) : "";
}

/** The first payment not yet fully paid, with what is left on it; null once all is paid. */
export function nextDue(
  rows: readonly Pick<ScheduleRow, "dueOn" | "amount">[],
  paid: string | number,
): { dueOn: string; amount: number } | null {
  let left = toCents(paid) ?? 0;
  for (const row of rows) {
    const due = toCents(row.amount) ?? 0;
    const covered = Math.min(left, due);
    left -= covered;
    if (covered < due) return { dueOn: row.dueOn, amount: (due - covered) / 100 };
  }
  return null;
}

/** Whether at least one monthly downpayment is fully paid, given what is left on each month. */
export function paidADownpaymentMonth(monthsLeft: readonly number[]): boolean {
  return monthsLeft.some((left) => left <= 0);
}

/** "1–30 days", "31–60 days", …: the label of the `index`-th 30-day overdue column. */
export const agingLabel = (index: number) => `${index * 30 + 1}–${(index + 1) * 30} days`;

/**
 * What is still owed on a schedule on `today` (both ISO dates): what is not due yet, and what is
 * overdue in 30-day steps (`late[0]` is 1–30 days, `late[1]` 31–60, …, as far as the oldest).
 * Paid amounts cover the earliest payments first, as on the bill.
 */
export function scheduleAging(
  rows: readonly Pick<ScheduleRow, "dueOn" | "amount">[],
  paid: string | number,
  today: string,
): { notDue: number; late: number[] } {
  const aging = { notDue: 0, late: [] as number[] };
  let left = toCents(paid) ?? 0;
  const dayOf = (iso: string) =>
    Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  for (const row of rows) {
    const due = toCents(row.amount) ?? 0;
    const covered = Math.min(left, due);
    left -= covered;
    const owed = due - covered;
    if (owed <= 0) continue;
    const daysLate = Math.round((dayOf(today) - dayOf(row.dueOn)) / 86_400_000);
    if (daysLate <= 0) {
      aging.notDue += owed / 100;
      continue;
    }
    const step = Math.floor((daysLate - 1) / 30);
    while (aging.late.length <= step) aging.late.push(0);
    aging.late[step] += owed / 100;
  }
  return aging;
}

/** The `?asOf=` date of an export: a real ISO date up to today, else today. */
export function parseAsOf(value: string | null | undefined, today: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const day = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) return today;
  return value > today ? today : value;
}
