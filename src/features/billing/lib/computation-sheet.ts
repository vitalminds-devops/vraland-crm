import { toCents } from "@/lib/utils/money";
import { lineVat } from "./vat";

/**
 * The miscellaneous charges, in cents, spread evenly over the monthly payments, the last one
 * taking the rounding, so they are paid off within the term. The reservation and the Balance carry
 * none, unless there are no monthly payments; then the Balance carries them. With `onBalance` (set
 * per bill line in Edit schedule) the Balance carries them all, when there is one. The computation
 * sheet and the CTS both spread them this way.
 */
export function spreadMisc(
  rows: readonly { label: string }[],
  misc: number,
  onBalance = false,
): number[] {
  const balance = rows.findLastIndex((row) => row.label === "Balance");
  if (onBalance && balance >= 0) return rows.map((_, index) => (index === balance ? misc : 0));
  const monthly = rows.some((row) => row.label !== "Reservation" && row.label !== "Balance");
  const carries = (row: { label: string }) =>
    row.label !== "Reservation" && (!monthly || row.label !== "Balance");
  const later = rows.filter(carries).length;
  const each = later ? Math.floor(misc / later) : 0;
  let seen = 0;
  return rows.map((row) => {
    if (!carries(row)) return 0;
    seen += 1;
    return seen === later ? misc - each * (later - 1) : each;
  });
}

/**
 * Each row's VAT share, in cents: spread over the monthly downpayment as the MCC is, so the
 * downpayment collects it. Unlike the MCC it is never moved to the Balance.
 */
export const spreadVat = (rows: readonly { label: string }[], vat: number) => spreadMisc(rows, vat);

/** Each row with its MCC and VAT shares (in cents) taken out, leaving its price part. */
export function withoutMisc<T extends { label: string; amount: string }>(
  rows: readonly T[],
  misc: number,
  onBalance = false,
  vat = 0,
): T[] {
  const spread = spreadMisc(rows, misc, onBalance);
  const vats = spreadVat(rows, vat);
  return rows.map((row, index) => ({
    ...row,
    amount: (Math.max(0, (toCents(row.amount) ?? 0) - spread[index] - vats[index]) / 100).toFixed(
      2,
    ),
  }));
}

const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 10000) / 100 : null;

/**
 * A bill as a computation sheet, in cents: the price, less the discount, plus VAT and the
 * miscellaneous charges, then each scheduled payment split into its price part and its
 * miscellaneous part. The miscellaneous charges spread evenly over the payments after the
 * reservation (the last one taking the rounding), as the sales team's sheet shows them.
 */
export function computationSheet(input: {
  lines: readonly { unitPrice: string; miscellaneousFee: string; vatRate?: string }[];
  reservationDiscount: string | null;
  schedule: readonly { label: string; dueOn: string; amount: string }[];
  /** The MCC paid with the Balance instead of the monthly payments. */
  miscOnBalance?: boolean;
}) {
  const cents = (value: string | null | undefined) => toCents(value || 0) ?? 0;
  const selling = input.lines.reduce((sum, line) => sum + cents(line.unitPrice), 0);
  const discount = cents(input.reservationDiscount);
  const net = selling - discount;
  const vat = Math.round(
    input.lines.reduce((sum, line) => sum + lineVat(line.unitPrice, line.vatRate) * 100, 0),
  );
  const misc = input.lines.reduce((sum, line) => sum + cents(line.miscellaneousFee), 0);

  const spread = spreadMisc(input.schedule, misc, input.miscOnBalance);
  const vats = spreadVat(input.schedule, vat);
  const rows = input.schedule.map((row, index) => {
    const amount = cents(row.amount);
    const rowMisc = Math.min(amount, spread[index]);
    const rowVat = Math.min(amount - rowMisc, vats[index]);
    return {
      label: row.label,
      dueOn: row.dueOn,
      price: amount - rowMisc - rowVat,
      vat: rowVat,
      misc: rowMisc,
      total: amount,
    };
  });

  return {
    selling,
    discount,
    discountPercent: percent(discount, selling),
    net,
    vat,
    misc,
    // MCC is a rate of the unit price, before the discount.
    miscPercent: percent(misc, selling),
    total: net + vat + misc,
    rows,
  };
}

/** The financing options a computation sheet estimates: lender, years and assumed yearly rate. */
export const FINANCING_ESTIMATES = [
  { lender: "Bank", years: 15, rate: 6.5 },
  { lender: "Pag-IBIG", years: 15, rate: 4.5 },
] as const;

/**
 * The monthly amortization, in cents, to finance `principal` (cents) over `years` at a yearly
 * `rate` percent: the standard loan payment, P × r / (1 − (1 + r)^−n), with r monthly.
 */
export function monthlyAmortization(principal: number, years: number, rate: number): number {
  const months = years * 12;
  const r = rate / 100 / 12;
  if (!principal || !months) return 0;
  return Math.round(r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months);
}
