import { amount } from "@/features/billing/lib/format";
import { unitsWithType } from "@/features/properties/lib/unit-codes";
import type { paymentMethods } from "@/features/billing/schemas/billing.schema";
import { amountInWords } from "@/lib/utils/money-words";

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
  ["units", "The unit paid for, as 2BR – 412"],
  ["parking", "The parking slot paid for, as B10"],
  ["received_by", "Who recorded the payment"],
  ["received_designation", "Their role"],
  ["received_date", "Date received"],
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
    units: unitsWithType(input.units),
    parking: input.parking.join(", "),
    received_by: input.receivedBy,
    received_designation: input.receivedDesignation,
    received_date: longDate(input.today),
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
