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

/** Each row with its MCC share (`misc`, in cents) taken out, leaving its price part. */
export function withoutMisc<T extends { label: string; amount: string }>(
  rows: readonly T[],
  misc: number,
  onBalance = false,
): T[] {
  const spread = spreadMisc(rows, misc, onBalance);
  return rows.map((row, index) => ({
    ...row,
    amount: (Math.max(0, (toCents(row.amount) ?? 0) - spread[index]) / 100).toFixed(2),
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
  const rows = input.schedule.map((row, index) => {
    const amount = cents(row.amount);
    const rowMisc = Math.min(amount, spread[index]);
    return {
      label: row.label,
      dueOn: row.dueOn,
      price: amount - rowMisc,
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
    /** The net price with VAT: what the downpayment and Balance percentages are taken of. */
    netWithVat: net + vat,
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

/**
 * What a bill line asks each month, in cents, MCC included when it is paid monthly: a saved
 * schedule's first month already holds it; a suggested one's is the bare monthly amortization,
 * so its MCC share is added. Without monthly payments, the line's monthly amortization.
 */
export function monthlyDue(section: {
  schedule: readonly { label: string; amount: string }[];
  saved: boolean;
  misc: string;
  miscOnBalance: boolean;
  monthlyAmortization: string | null;
}): number {
  const month = section.schedule.findIndex(
    (row) => row.label !== "Reservation" && row.label !== "Balance",
  );
  const base = toCents(section.monthlyAmortization);
  if (month < 0) return base ?? 0;
  const amount = toCents(section.schedule[month].amount) ?? 0;
  if (section.saved || base === null) return amount;
  return (
    amount + spreadMisc(section.schedule, toCents(section.misc) ?? 0, section.miscOnBalance)[month]
  );
}

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
/** "05-Nov-26", as the sales team writes due dates. */
export const sheetDue = (on: string) =>
  `${on.slice(8, 10)}-${monthYear.format(new Date(`${on}T00:00:00Z`)).replace(" ", "-")}`;

/**
 * Each sheet row's number and name as the sales team writes them: the reservation is payment 0,
 * the months count from 1, the balance has no number. `balanceName` names the balance row.
 */
export function sheetRowNames(
  rows: readonly { label: string; misc: number; price: number }[],
  balanceName: (price: number) => string = () => "Balance",
) {
  let counted = 0;
  return rows.map((row) =>
    row.label === "Reservation"
      ? { no: 0, name: "Reservation Deposit" }
      : row.label === "Balance"
        ? { no: "" as const, name: balanceName(row.price) }
        : { no: ++counted, name: row.misc ? "Monthly Downpayment + MCC" : "Monthly Downpayment" },
  );
}
