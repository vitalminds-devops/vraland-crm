import { toAmount, toCents } from "@/lib/utils/money";
import type { ScheduleRow } from "./payment-schedule";
import { lineVat } from "./vat";

const cents = (value: string | number | null | undefined) => toCents(value ?? 0) ?? 0;

/**
 * What each bill line (a unit or parking slot) comes to, in cents: its price, its share of the
 * discount, its VAT and miscellaneous fee, and their total. The discount is shared by price, the
 * last priced line taking the rounding, so the lines add up to the bill.
 */
export function lineTotals(
  lines: readonly {
    unitPrice: string | number;
    vatRate?: string | number | null;
    miscellaneousFee: string | number;
  }[],
  reservationDiscount: string | number | null,
) {
  const prices = lines.map((line) => cents(line.unitPrice));
  const all = prices.reduce((sum, price) => sum + price, 0);
  const discount = cents(reservationDiscount);
  const last = prices.findLastIndex((price) => price > 0);
  let given = 0;
  return lines.map((line, index) => {
    const share =
      !all || index > last
        ? 0
        : index === last
          ? discount - given
          : Math.round((discount * prices[index]) / all);
    given += share;
    const vat = Math.round(lineVat(line.unitPrice, line.vatRate) * 100);
    const misc = cents(line.miscellaneousFee);
    return {
      price: prices[index],
      discount: share,
      vat,
      misc,
      total: prices[index] - share + vat + misc,
    };
  });
}

/** `part` of `whole` of an amount, to the centavo, as a numeric column stores it. */
export const shareAmount = (value: string | null, part: number, whole: number) =>
  value === null || !whole ? value : toAmount(Math.round((cents(value) * part) / whole) / 100);

/**
 * A line's part of a whole-bill schedule: each payment scaled to `part` of `whole` (in cents),
 * the last one taking the rounding so the rows add up to `part`.
 */
export function shareSchedule(rows: readonly ScheduleRow[], part: number, whole: number) {
  const scaled = rows.map((row) => (whole ? Math.round((cents(row.amount) * part) / whole) : 0));
  if (scaled.length)
    scaled[scaled.length - 1] += part - scaled.reduce((sum, value) => sum + value, 0);
  return rows.map((row, index) => ({ ...row, amount: toAmount(scaled[index] / 100) }));
}

type LineKey = {
  unitId: string | null;
  parkingSlotId: string | null;
  unitLabel: string;
  houseImprovement?: boolean;
};
// A unit's own line and its House improvement line bill the same unit but are different lines.
const sameThing = (a: LineKey, b: LineKey) =>
  a.unitId || b.unitId
    ? a.unitId === b.unitId && Boolean(a.houseImprovement) === Boolean(b.houseImprovement)
    : a.parkingSlotId || b.parkingSlotId
      ? a.parkingSlotId === b.parkingSlotId
      : a.unitLabel === b.unitLabel;

/**
 * For each line being saved, the id of the saved line that bills the same unit, slot or (for a
 * line with neither) label, so it keeps its schedule and payments; null for a new line.
 */
export function keptLineIds(
  saved: readonly (LineKey & { id: string })[],
  next: readonly LineKey[],
) {
  const free = [...saved];
  return next.map((line) => {
    const index = free.findIndex((old) => sameThing(old, line));
    return index < 0 ? null : free.splice(index, 1)[0].id;
  });
}

type Terms = {
  unitPrice: string | number;
  vatRate?: string | number | null;
  miscellaneousFee: string | number;
  reservationFee?: string | number | null;
  monthlyAmortization?: string | number | null;
};

/**
 * The kept lines whose saved schedule no longer fits after a bill edit: what the line comes to
 * changed (its price, VAT, fee or share of the discount), or its reservation fee or monthly
 * amortization did. Their schedules are made again from the new figures.
 */
export function retermedLineIds(
  before: readonly (Terms & { id: string })[],
  beforeDiscount: string | number | null,
  after: readonly (Terms & { id: string | null })[],
  afterDiscount: string | number | null,
) {
  const old = lineTotals(before, beforeDiscount);
  const now = lineTotals(after, afterDiscount);
  const same = (a?: string | number | null, b?: string | number | null) =>
    toCents(a ?? null) === toCents(b ?? null);
  return after.flatMap((line, index) => {
    const was = line.id ? before.findIndex((old) => old.id === line.id) : -1;
    if (was < 0) return [];
    const unchanged =
      old[was].total === now[index].total &&
      same(before[was].reservationFee, line.reservationFee) &&
      same(before[was].monthlyAmortization, line.monthlyAmortization);
    return unchanged ? [] : [line.id as string];
  });
}

/**
 * The miscellaneous fee rates the lines carry, each as a percent of its own price: "7%", or
 * "7%, 5%" when they differ. Empty when no line has one.
 */
export const miscRates = (
  lines: readonly { unitPrice: string | number; miscellaneousFee: string | number }[],
) =>
  [
    ...new Set(
      lines
        .filter((line) => cents(line.miscellaneousFee) > 0 && cents(line.unitPrice) > 0)
        .map(
          (line) =>
            Math.round((cents(line.miscellaneousFee) / cents(line.unitPrice)) * 10000) / 100,
        ),
    ),
  ]
    .map((rate) => `${rate}%`)
    .join(", ");

/**
 * The House improvement lines a bill is missing: one for each unit line whose type now has a
 * House improvement and that has no such line yet. Each takes the type's price and fees, and the
 * unit line's miscellaneous fee rate; VAT starts at 0 for staff to set.
 */
export function missingHouseImprovement(
  lines: readonly {
    unitId?: string | null;
    unitLabel: string;
    unitPrice: string | number;
    miscellaneousFee: string | number;
    houseImprovement?: boolean;
  }[],
  types: Readonly<
    Record<
      string,
      {
        price: string;
        reservationFee: string | null;
        monthlyAmortization: string | null;
        vatRate?: string | null;
        miscellaneousRate?: string | null;
      }
    >
  >,
) {
  const has = new Set(lines.filter((line) => line.houseImprovement).map((line) => line.unitId));
  return lines.flatMap((line) => {
    const type = line.unitId ? types[line.unitId] : undefined;
    if (!line.unitId || line.houseImprovement || !type || has.has(line.unitId)) return [];
    const unitPrice = cents(line.unitPrice);
    // The type's own rate, else the same share as the unit's line.
    const rate =
      type.miscellaneousRate != null
        ? Number(type.miscellaneousRate) / 100
        : unitPrice
          ? cents(line.miscellaneousFee) / unitPrice
          : 0;
    return [
      {
        unitId: line.unitId,
        houseImprovement: true,
        unitLabel: `House improvement · ${line.unitLabel}`.slice(0, 220),
        unitPrice: toAmount(cents(type.price) / 100),
        miscellaneousFee: toAmount(Math.round(cents(type.price) * rate) / 100),
        vatRate: type.vatRate != null ? String(Number(type.vatRate)) : "0",
        reservationFee: type.reservationFee,
        monthlyAmortization: type.monthlyAmortization,
      },
    ];
  });
}

/**
 * A new bill line with its unit type's rates: the miscellaneous fee as that percent of its price,
 * and its VAT. A rate left blank on the type leaves the line as it was.
 */
export function withTypeRates<T extends { unitPrice: string; miscellaneousFee: string }>(
  line: T,
  rates: { vatRate: string | null; miscellaneousRate: string | null },
): T & { vatRate?: string } {
  return {
    ...line,
    ...(rates.miscellaneousRate != null && {
      miscellaneousFee: toAmount(
        Math.round((cents(line.unitPrice) * Number(rates.miscellaneousRate)) / 100) / 100,
      ),
    }),
    ...(rates.vatRate != null && { vatRate: String(Number(rates.vatRate)) }),
  };
}
