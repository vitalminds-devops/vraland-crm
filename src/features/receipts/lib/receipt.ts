import { amount } from "@/features/billing/lib/format";
import {
  computationSheet,
  sheetDue,
  sheetRowNames,
} from "@/features/billing/lib/computation-sheet";
import { unitsWithType } from "@/features/properties/lib/unit-codes";
import type { paymentMethods } from "@/features/billing/schemas/billing.schema";
import { toAmount, toCents } from "@/lib/utils/money";
import { amountInWords } from "@/lib/utils/money-words";
import { z } from "zod";

type PaymentMethod = (typeof paymentMethods)[number];

/** What the AR says the money is for, by the payment's type. */
export const receiptPurpose: Record<string, string> = {
  reservation: "Reservation fee",
  downpayment: "Downpayment",
  monthly: "Monthly amortization",
  full_payment: "Full payment",
};

/** Every `{field}` an AR template can use, with what it holds, for the Templates list. */
export const RECEIPT_FIELDS = [
  ["date", "Date the payment was recorded"],
  ["buyer_name", "Buyer (Last, First Middle)"],
  ["amount", "Amount, as 15,000.00"],
  ["amount_words", "Amount in words"],
  ["transfer_mark", "★ when paid by bank transfer or online"],
  ["cash_mark", "★ when paid in cash"],
  ["check_mark", "★ when paid by check"],
  ["bank_details", "Section kept only for a bank transfer: {#bank_details}…{/bank_details}"],
  ["bank", "Bank"],
  ["branch", "Branch"],
  ["reference_no", "Invoice no."],
  ["payment_date", "Date paid"],
  ["payment_for", "What it pays for and the month paid, as RESERVATION FEE – JANUARY 2027"],
  ["payment_for_due", "The same with the month of the payment it is for"],
  ["development", "Development"],
  ["location", "Development's city and province"],
  ["tower", "Tower"],
  ["floor", "Floor"],
  ["units", "The unit paid for, as 2BR – 412; for parking alone, as Parking B10"],
  ["parking", "The parking slot paid for, as B10"],
  ["received_by", "Who recorded the payment"],
  ["received_designation", "Their role"],
  ["received_date", "Date received"],
] as const;

/** The computation table an AR template can add: the paid line's schedule, as on the sheet. */
export const RECEIPT_TABLE_FIELDS = [
  [
    "schedule",
    "Computation rows: {#schedule}{no} {label} {due} {amount} {misc} {total} {status}{/schedule}",
  ],
  ["schedule_months", "How many monthly payments, as in 145 MONTHS DOWNPAYMENT"],
  ["schedule_total", "Remaining balance before miscellaneous charges"],
  ["schedule_misc_total", "Miscellaneous charges still to pay"],
  ["schedule_grand_total", "Remaining balance: everything still to pay"],
] as const;

/** "2026-12-07" → "December 7, 2026". */
export const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** "2027-01-14" → "January 2027". */
const monthYear = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** "FIFTEEN THOUSAND AND 50/100" → "Fifteen Thousand and 50/100", as the AR writes it. */
const sentenceWords = (words: string) =>
  words.toLowerCase().replace(/\b(?!and\b)[a-z]/g, (letter) => letter.toUpperCase());

/** "RESERVATION FEE – HOUSE IMPROVEMENT – JANUARY 2027": what a payment is for, and a month. */
const paymentFor = (
  input: { classification: string; houseImprovement?: boolean },
  monthOf: string,
) =>
  [
    receiptPurpose[input.classification] ?? input.classification,
    input.houseImprovement ? "House improvement" : "",
    monthYear(monthOf),
  ]
    .filter(Boolean)
    .join(" – ")
    .toUpperCase();

/** Which month an AR names: the month it was paid in, or the month of the payment it is for. */
export const receiptMonths = [
  { id: "paid", label: "Month paid" },
  { id: "due", label: "Month it's for" },
] as const;

/** The AR's fields with `payment_for` naming the month `?month=` asks for (paid by default). */
export function withMonth(fields: Record<string, string>, month: string | null | undefined) {
  return month === "due" && fields.payment_for_due
    ? { ...fields, payment_for: fields.payment_for_due }
    : fields;
}

/** The AR's fields, each a plain string; anything unknown stays empty on the document. */
export function receiptFields(input: {
  today: string;
  buyerName: string;
  amount: string;
  method: PaymentMethod;
  bank: string;
  branch: string;
  referenceNo: string;
  paidOn: string;
  /** The payment's type; a House improvement line's payment says so. */
  classification: string;
  houseImprovement?: boolean;
  development: { name: string; city: string | null; province: string | null } | null;
  tower: string | null;
  units: readonly { type: string | null; code: string; floor: string | null }[];
  parking: readonly string[];
  receivedBy: string;
  receivedDesignation: string;
}): Record<(typeof RECEIPT_FIELDS)[number][0], string> {
  // A star in the template's box for the method used; financing and others star none.
  const mark = (...methods: PaymentMethod[]) => (methods.includes(input.method) ? "★" : "");
  return {
    date: longDate(input.today),
    buyer_name: input.buyerName,
    amount: amount(input.amount),
    amount_words: sentenceWords(amountInWords(input.amount)),
    transfer_mark: mark("bank_transfer", "online"),
    cash_mark: mark("cash"),
    check_mark: mark("check"),
    // The Bank and Branch lines print only for a bank transfer.
    bank_details: input.method === "bank_transfer" ? "yes" : "",
    bank: input.bank,
    branch: input.branch,
    reference_no: input.referenceNo,
    payment_date: longDate(input.paidOn),
    // With the month it was paid in, as RESERVATION FEE – JANUARY 2027; `payment_for_due` with the
    // month of the schedule row it pays instead. `?month=due` prints that one (withMonth).
    payment_for: paymentFor(input, input.paidOn),
    payment_for_due: paymentFor(input, input.today),
    development: input.development?.name ?? "",
    location: [input.development?.city, input.development?.province].filter(Boolean).join(", "),
    tower: input.tower ?? "",
    floor: [...new Set(input.units.map((unit) => unit.floor).filter(Boolean))].join(", "),
    // A parking-only payment names its slot here, so the template's Unit/s line isn't blank.
    units: input.units.length
      ? unitsWithType(input.units)
      : input.parking.length
        ? `Parking ${input.parking.join(", ")}`
        : "",
    parking: input.parking.join(", "),
    received_by: input.receivedBy,
    received_designation: input.receivedDesignation,
    received_date: longDate(input.today),
  };
}

/**
 * The line's computation table: each scheduled payment split into its price part (`amount`) and
 * its miscellaneous part (`misc`) as the computation sheet spreads them, `total` being the
 * payment itself. Empty without a saved schedule.
 */
export function receiptSchedule(input: {
  rows: readonly { label: string; dueOn: string; amount: string }[];
  /** The line's miscellaneous fee. */
  misc: string;
  miscOnBalance: boolean;
  /** Paid on the line up to and including this AR's payment; covers the earliest rows first. */
  paid?: string;
}) {
  // The sheet's own split, so the AR and the computation sheet never disagree.
  const parts = computationSheet({
    lines: [{ unitPrice: "0", miscellaneousFee: input.misc }],
    reservationDiscount: null,
    schedule: input.rows,
    miscOnBalance: input.miscOnBalance,
  }).rows;
  const names = sheetRowNames(parts);
  // What is still owed on each row once the payments cover the earliest first; on a part-paid
  // row the payment goes to its price before its MCC.
  let left = Math.round(Number(input.paid ?? 0) * 100);
  const owed = parts.map((part) => {
    const covered = Math.min(left, part.total);
    left -= covered;
    const price = Math.max(0, part.price - covered);
    return { price, misc: part.total - covered - price, total: part.total - covered };
  });
  const paidRow = parts.map((part, index) => part.total > 0 && owed[index].total <= 0);
  // The totals are the remaining balance: what is left to pay, not the whole schedule.
  const sum = (key: "price" | "misc" | "total") =>
    parts.length ? amount(owed.reduce((all, row) => all + row[key], 0) / 100) : "";
  return {
    // Numbered, named and dated as the computation sheet writes them.
    schedule: parts.map((part, index) => ({
      no: String(names[index].no),
      label: names[index].name,
      due: sheetDue(part.dueOn),
      amount: amount(part.price / 100),
      misc: part.misc ? amount(part.misc / 100) : "-",
      total: amount(part.total / 100),
      status: paidRow[index] ? "PAID" : "UNPAID",
    })),
    schedule_months: parts.length
      ? String(names.filter((name) => typeof name.no === "number" && name.no > 0).length)
      : "",
    schedule_total: sum("price"),
    schedule_misc_total: sum("misc"),
    schedule_grand_total: sum("total"),
  };
}

export type ReceiptInput = Parameters<typeof receiptFields>[0];

const distinctJoin = (values: readonly (string | null)[]) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))].join(", ");

/**
 * One AR for payments made together, the same way, on several bill lines (a unit and its
 * parking, say): the first payment's date, the amounts added, every bank, invoice no., unit and
 * slot. It is House improvement only when every payment is.
 */
export function mergeReceiptInputs([first, ...rest]: readonly [
  ReceiptInput,
  ...ReceiptInput[],
]): ReceiptInput {
  const all = [first, ...rest];
  const units = all.flatMap((input) => input.units);
  return {
    ...first,
    amount: toAmount(all.reduce((sum, input) => sum + toCents(input.amount), 0) / 100),
    bank: distinctJoin(all.map((input) => input.bank)),
    branch: distinctJoin(all.map((input) => input.branch)),
    referenceNo: distinctJoin(all.map((input) => input.referenceNo)),
    houseImprovement: all.every((input) => input.houseImprovement),
    tower: distinctJoin(all.map((input) => input.tower)) || null,
    units: units.filter(
      (unit, index) =>
        units.findIndex((other) => other.code === unit.code && other.floor === unit.floor) ===
        index,
    ),
    parking: [...new Set(all.flatMap((input) => input.parking))],
  };
}

/**
 * An AR's or LOI's fields dated `date` (yyyy-mm-dd) instead: its date, and the dates received
 * and paid it shows. Unchanged without one.
 */
export function redated(fields: Record<string, string>, date: string | null) {
  if (!date) return fields;
  const on = longDate(date);
  // A paid date left empty (the LOI's check date, when not a check) stays empty.
  const shown = ["received_date", "payment_date", "check_date"].filter((key) => fields[key]);
  return { ...fields, date: on, ...Object.fromEntries(shown.map((key) => [key, on])) };
}

/** "AR-0024": an AR's number, counted per organization in the order ARs were made. */
export const receiptNumber = (number: number) => `AR-${String(number).padStart(4, "0")}`;

/** The bill lines asked to merge onto an AR (`?line=a&line=b`), keeping only well-formed ids. */
export const receiptLineIds = (requested: string | readonly string[] | null | undefined) =>
  (typeof requested === "string" ? [requested] : (requested ?? [])).filter(
    (id) => z.uuid().safeParse(id).success,
  );

/** A payment's AR (or `loi`) page: that payment alone, at its own amount. */
export function paymentReceiptHref(paymentId: string, doc?: "loi") {
  return `/paperwork/receipts/${paymentId}?from=payment${doc ? `&doc=${doc}` : ""}`;
}
