import { amount } from "@/features/billing/lib/format";
import { computationSheet } from "@/features/billing/lib/computation-sheet";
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
  ["payment_for", "What it pays for, as RESERVATION FEE or MONTHLY AMORTIZATION"],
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
  ["schedule", "Computation rows: {#schedule}{label} {due} {amount} {misc} {total}{/schedule}"],
  ["schedule_total", "Computation total before miscellaneous charges"],
  ["schedule_misc_total", "Miscellaneous charges in the computation"],
  ["schedule_grand_total", "Everything the computation pays"],
] as const;

/** "2026-12-07" → "December 7, 2026". */
export const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** "FIFTEEN THOUSAND AND 50/100" → "Fifteen Thousand and 50/100", as the AR writes it. */
const sentenceWords = (words: string) =>
  words.toLowerCase().replace(/\b(?!and\b)[a-z]/g, (letter) => letter.toUpperCase());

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
    payment_for: [
      receiptPurpose[input.classification] ?? input.classification,
      input.houseImprovement ? "House improvement" : "",
    ]
      .filter(Boolean)
      .join(" – ")
      .toUpperCase(),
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
}) {
  // The sheet's own split, so the AR and the computation sheet never disagree.
  const parts = computationSheet({
    lines: [{ unitPrice: "0", miscellaneousFee: input.misc }],
    reservationDiscount: null,
    schedule: input.rows,
    miscOnBalance: input.miscOnBalance,
  }).rows.map((row) => ({ ...row, due: longDate(row.dueOn) }));
  const sum = (key: "price" | "misc" | "total") =>
    parts.length ? amount(parts.reduce((all, part) => all + part[key], 0) / 100) : "";
  return {
    schedule: parts.map((part) => ({
      label: part.label,
      due: part.due,
      amount: amount(part.price / 100),
      misc: part.misc ? amount(part.misc / 100) : "",
      total: amount(part.total / 100),
    })),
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

type BillPayment = {
  id: string;
  billItemId: string | null;
  classification: string;
  paidOn: string;
  method: string;
};

/**
 * A payment's AR (or `loi`) page with the other lines paid with it merged in: payments of its
 * kind, day and method, as one receipt for a unit and its parking paid together.
 */
export function mergedReceiptHref(
  anchor: BillPayment,
  payments: readonly BillPayment[],
  doc?: "loi",
) {
  const lines = anchor.billItemId
    ? payments.flatMap((payment) =>
        payment.billItemId &&
        payment.billItemId !== anchor.billItemId &&
        payment.classification === anchor.classification &&
        payment.paidOn === anchor.paidOn &&
        payment.method === anchor.method
          ? [payment.billItemId]
          : [],
      )
    : [];
  const query = new URLSearchParams([
    ["from", "payment"],
    ...(doc ? [["doc", doc]] : []),
    ...[...new Set(lines)].map((line) => ["line", line]),
  ]);
  return `/paperwork/receipts/${anchor.id}?${query}`;
}
