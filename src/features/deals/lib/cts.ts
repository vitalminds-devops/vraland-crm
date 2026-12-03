import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

import { amount } from "@/features/billing/lib/format";
import { amountInWords, numberInWords } from "@/lib/utils/money-words";
import { toCents } from "@/lib/utils/money";

/** The fields a CTS template can use, each written `{name}` in the Word file. */
export const CTS_FIELDS = [
  ["buyer_name", "Buyer's full name"],
  ["buyer_citizenship", "Citizenship"],
  ["buyer_address", "Address"],
  ["buyer_phone", "Mobile number"],
  ["buyer_email", "Email"],
  ["buyer_tin", "TIN"],
  ["unit_type", "Unit type"],
  ["unit_code", "Unit identifier"],
  ["floor", "Floor"],
  ["floor_area", "Floor area"],
  ["price", "Purchase price, VAT included"],
  ["price_net", "Purchase price less VAT"],
  ["reservation", "Reservation fee"],
  ["down_payment", "Monthly payments' total"],
  ["months", "Number of monthly payments"],
  ["first_installment", "First monthly payment"],
  ["balance", "Balance after them"],
] as const;

export type CtsInput = {
  buyer: {
    name: string;
    citizenship: string;
    address: string;
    phone: string;
    email: string;
    tin: string;
  };
  units: { type: string | null; code: string; floor: string | null; area: string | null }[];
  bill: { itemsTotal: string; reservationDiscount: string; vatAmount: string };
  schedule: { label: string; amount: string }[];
};

const joined = (values: (string | null)[]) =>
  [...new Set(values.filter((value): value is string => !!value))].join(", ");

/**
 * What goes into each `{field}`: the buyer and units as saved, and the bill's price and schedule.
 * Monthly rows make the down payment; the balance is what the price leaves after the reservation
 * and those rows, so the contract's figures always add up.
 */
export function ctsFields(input: CtsInput): Record<string, string> {
  const net = toCents(input.bill.itemsTotal) - toCents(input.bill.reservationDiscount);
  const price = net + toCents(input.bill.vatAmount);
  const sum = (rows: { amount: string }[]) =>
    rows.reduce((total, row) => total + toCents(row.amount), 0);
  const reservation = sum(input.schedule.filter((row) => row.label === "Reservation"));
  const months = input.schedule.filter(
    (row) => row.label !== "Reservation" && row.label !== "Balance",
  );
  const down = sum(months);
  const first = months.length ? toCents(months[0].amount) : 0;
  const money = (name: string, cents: number) => ({
    [name]: amount(cents / 100),
    [`${name}_words`]: amountInWords(cents / 100),
  });
  return {
    buyer_name: input.buyer.name,
    buyer_citizenship: input.buyer.citizenship || "Filipino",
    buyer_address: input.buyer.address,
    buyer_phone: input.buyer.phone,
    buyer_email: input.buyer.email,
    buyer_tin: input.buyer.tin,
    unit_type: joined(input.units.map((unit) => unit.type)),
    unit_code: joined(input.units.map((unit) => unit.code)),
    floor: joined(input.units.map((unit) => unit.floor)),
    floor_area: joined(input.units.map((unit) => (unit.area ? `${Number(unit.area)} sq m` : null))),
    ...money("price", price),
    ...money("price_net", net),
    ...money("reservation", reservation),
    ...money("down_payment", down),
    months: String(months.length),
    months_words: numberInWords(months.length),
    ...money("first_installment", first),
    ...money("balance", Math.max(0, price - reservation - down)),
  };
}

function compile(template: Uint8Array) {
  const zip = new PizZip(template);
  // Word puts the file's title in its properties, where a stray brace would read as a field.
  for (const name of ["docProps/core.xml", "docProps/app.xml"]) {
    const file = zip.file(name);
    if (file) zip.file(name, file.asText().replace(/[{}]/g, ""));
  }
  return new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    // A field the CRM doesn't know stays blank rather than failing the whole contract.
    nullGetter: () => "",
  });
}

/** Null when the Word file can be filled, else what's wrong with it in a few words. */
export function ctsTemplateError(template: Uint8Array): string | null {
  try {
    compile(template);
    return null;
  } catch (error) {
    const fields = (
      error as { properties?: { errors?: { properties?: { xtag?: string } }[] } }
    ).properties?.errors
      ?.map((item) => item.properties?.xtag)
      .filter(Boolean);
    return fields?.length
      ? `Fix these fields in the file: ${fields.join(", ")}.`
      : "Choose a Word file (.docx).";
  }
}

/** The template with every `{field}` filled in, as a Word file. */
export function fillCts(template: Uint8Array, fields: Record<string, string>): Buffer {
  const doc = compile(template);
  doc.render(fields);
  return doc.toBuffer();
}
