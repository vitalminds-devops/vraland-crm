import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

import { amount } from "@/features/billing/lib/format";
import { lineTotals } from "@/features/billing/lib/bill-lines";
import { spreadMisc } from "@/features/billing/lib/computation-sheet";
import { amountInWords, numberInWords } from "@/lib/utils/money-words";
import { toCents } from "@/lib/utils/money";
import { unitsWithType } from "@/features/properties/lib/unit-codes";

/** The fields a CTS template can use, each written `{name}` in the Word file. */
export const CTS_FIELDS = [
  ["buyer_name", "Buyer's full name"],
  ["buyer_citizenship", "Citizenship"],
  ["buyer_civil_status", "single, or married to the spouse"],
  ["buyer_spouse", "Spouse, when married"],
  ["buyer_address", "Address"],
  ["buyer_phone", "Mobile number"],
  ["buyer_email", "Email"],
  ["buyer_tin", "TIN"],
  ["unit_type", "Unit type"],
  ["unit_code", "Unit identifier"],
  ["units", "Units, type and identifier, as 2BR – 412"],
  ["floor", "Floor"],
  ["floor_area", "Floor area"],
  ["price", "Purchase price, VAT included"],
  ["price_net", "Purchase price less VAT"],
  ["vat_clause", "VAT-exempt, or inclusive of value-added tax"],
  ["reservation", "Reservation fee"],
  ["down_payment", "Down payment: the reservation"],
  ["months", "Number of monthly payments"],
  ["first_installment", "First monthly payment"],
  ["balance", "Balance after them"],
  ["reservation_date", "Date the reservation is due"],
  ["equity", "Equity: the monthly payments added up"],
  ["first_due", "First monthly payment's due date"],
  ["last_due", "Last monthly payment's due date"],
  ["loan_balance", "Loan takeout balance: the price less the reservation and equity"],
  ["tower", "Tower"],
  ["unit_price", "The unit's own price, for the Fit-Out Agreement"],
  [
    "schedule",
    "Payment schedule rows: {#schedule}{label} {due} {amount} {misc} {total}{/schedule}",
  ],
  [
    "has_vat",
    "Shows a part only with VAT: {#has_vat}…{/has_vat}, or without it: {^has_vat}…{/has_vat}",
  ],
  ["schedule_total", "Payment schedule total: the purchase price"],
  ["schedule_net_total", "Payment schedule total before VAT"],
  ["schedule_vat_total", "VAT in the schedule"],
  ["schedule_misc_total", "Miscellaneous charges in the schedule"],
  ["schedule_grand_total", "Everything the schedule pays"],
  ["signing_day", "Day made, as in 4th"],
  ["signing_month", "Month made"],
  ["signing_year", "Year made"],
  ["signing_place", "Where: the development's city"],
] as const;

export type CtsInput = {
  buyer: {
    name: string;
    citizenship: string;
    /** Empty when not married. */
    spouse: string;
    /** As on the contact: Single, Married, …; empty when not set. */
    civilStatus: string;
    address: string;
    phone: string;
    email: string;
    tin: string;
  };
  units: { type: string | null; code: string; floor: string | null; area: string | null }[];
  bill: {
    itemsTotal: string;
    reservationDiscount: string;
    vatAmount: string;
    /** The units' miscellaneous charges, paid with the monthly payments. */
    miscellaneousFee: string;
    /** Its MCC paid with the Balance instead of the monthly payments (set in Edit schedule). */
    miscOnBalance?: boolean;
  };
  /** The bill's payment schedule; `dueOn` is `yyyy-MM-dd`. */
  schedule: { label: string; amount: string; dueOn?: string }[];
  /** The day it is made (`yyyy-MM-dd`) and where: the development's city. */
  signing: { on: string; place: string };
  /** The tower the unit is in; empty for parking or other lines. */
  tower?: string;
  /** The unit's own line price (for a House improvement line, the unit it improves). */
  unitPrice?: string;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
export function ordinal(day: number): string {
  const teen = day % 100 >= 11 && day % 100 <= 13;
  const suffix = teen
    ? "th"
    : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th");
  return `${day}${suffix}`;
}

/**
 * The floor area the contract states: one unit's, or the total for several (2A, 2B and 2E at
 * 56 sq m each are 168 sq m). When a unit has none, a total would be wrong, so each known one
 * is named instead: "2A 56 sq m, 2B 60 sq m".
 */
export function floorArea(units: { code: string; area: string | null }[]): string {
  const sqm = (value: number) => `${Number(value.toFixed(2))} sq m`;
  if (units.length === 1) return units[0].area ? sqm(Number(units[0].area)) : "";
  if (units.length && units.every((unit) => unit.area))
    return sqm(units.reduce((sum, unit) => sum + Number(unit.area), 0));
  return units
    .filter((unit) => unit.area)
    .map((unit) => `${unit.code} ${sqm(Number(unit.area))}`)
    .join(", ");
}

/**
 * The bill and schedule for one CTS. A CTS is made per bill line (a unit or a parking slot), so
 * the other lines drop from the price and VAT, and the discount is shared between the lines by
 * price. `schedule` is the line's own; its payments are scaled to the purchase price (leaving the
 * miscellaneous fee out), so they add up to it.
 */
export function forLine(input: {
  /** The bill's lines; `chosen` marks the one this contract sells. */
  lines: { unitPrice: string; vatRate: string; miscellaneousFee: string; chosen: boolean }[];
  reservationDiscount: string;
  schedule: CtsInput["schedule"];
  /** The chosen line's MCC paid with the Balance. */
  miscOnBalance?: boolean;
}): Pick<CtsInput, "bill" | "schedule"> {
  // The bill's own split, so the contract's price is the bill line's to the centavo.
  const sold = lineTotals(input.lines, input.reservationDiscount).filter(
    (_, index) => input.lines[index].chosen,
  );
  const add = (key: "price" | "discount" | "vat" | "misc") =>
    sold.reduce((sum, line) => sum + line[key], 0);
  const itemsTotal = add("price");
  const discount = add("discount");
  const vat = add("vat");
  const misc = add("misc");
  // The bill's schedule carries the miscellaneous fee on the monthly payments (spreadMisc); the
  // contract's schedule pays the purchase price, so each payment gives back its exact share. The
  // reservation carries none and stays whole; the last payment takes any rounding.
  const price = itemsTotal - discount + vat;
  const spread = spreadMisc(input.schedule, misc, input.miscOnBalance);
  const amounts = input.schedule.map((row, index) => toCents(row.amount) - spread[index]);
  if (amounts.length)
    amounts[amounts.length - 1] += price - amounts.reduce((sum, part) => sum + part, 0);
  return {
    bill: {
      itemsTotal: (itemsTotal / 100).toFixed(2),
      reservationDiscount: (discount / 100).toFixed(2),
      vatAmount: (vat / 100).toFixed(2),
      miscellaneousFee: (misc / 100).toFixed(2),
      miscOnBalance: input.miscOnBalance,
    },
    schedule: input.schedule.map((row, index) => ({
      ...row,
      amount: (amounts[index] / 100).toFixed(2),
    })),
  };
}

/**
 * A unit's floor area in square metres, as a string: its own, else its type's, else the size it
 * is drawn on its floor plan, else its type's drawing. Null when none of them has one.
 */
export function unitArea(unit: {
  own: string | null;
  typeArea: string | null;
  placement?: { w: number; h: number } | null;
  typeDesign?: { width: number; depth: number } | null;
}): string | null {
  if (unit.own) return unit.own;
  if (unit.typeArea) return unit.typeArea;
  const drawn =
    unit.placement ?? (unit.typeDesign && { w: unit.typeDesign.width, h: unit.typeDesign.depth });
  return drawn && drawn.w > 0 && drawn.h > 0 ? (drawn.w * drawn.h).toFixed(2) : null;
}

type BuyerDetails = Omit<CtsInput["buyer"], "spouse">;

/** How a contract says it: "single", "married to BEN CRUZ"; empty when not set. */
export function civilStatusPhrase(status: string, spouse: string): string {
  if (!status) return "";
  if (status === "Married") return spouse ? `married to ${spouse}` : "married";
  return status.toLowerCase();
}

/**
 * The buyer as last edited: the contact and the bill's applicant details are both editable, so
 * whichever was saved more recently wins each field, and the other fills any it leaves empty.
 */
export function latestBuyer(
  contact: { details: BuyerDetails; savedAt: Date },
  applicant: { details: BuyerDetails; savedAt: Date } | null,
): BuyerDetails {
  if (!applicant) return contact.details;
  const [newer, older] =
    applicant.savedAt > contact.savedAt
      ? [applicant.details, contact.details]
      : [contact.details, applicant.details];
  const field = (key: keyof BuyerDetails) => newer[key] || older[key];
  return {
    name: field("name"),
    citizenship: field("citizenship"),
    address: field("address"),
    phone: field("phone"),
    email: field("email"),
    tin: field("tin"),
    civilStatus: field("civilStatus"),
  };
}

const joined = (values: (string | null)[]) =>
  [...new Set(values.filter((value): value is string => !!value))].join(", ");

/**
 * What goes into each `{field}`: the buyer and units as saved, and the bill's price and schedule.
 * Monthly rows make the down payment; the balance is what the price leaves after the reservation
 * and those rows, so the contract's figures always add up.
 */
/** One row of the contract's payment schedule table. */
/**
 * `amount` pays the price, `net` and `vat` being its parts before VAT and VAT; `misc` pays the
 * miscellaneous charges; `total` is the price and the charges.
 */
export type ScheduleLine = {
  label: string;
  due: string;
  amount: string;
  net: string;
  vat: string;
  misc: string;
  total: string;
};

export function ctsFields(input: CtsInput): Record<string, string | ScheduleLine[]> {
  const net = toCents(input.bill.itemsTotal) - toCents(input.bill.reservationDiscount);
  const price = net + toCents(input.bill.vatAmount);
  const sum = (rows: { amount: string }[]) =>
    rows.reduce((total, row) => total + toCents(row.amount), 0);
  const reservation = sum(input.schedule.filter((row) => row.label === "Reservation"));
  const months = input.schedule.filter(
    (row) => row.label !== "Reservation" && row.label !== "Balance",
  );
  // The down payment is the reservation; the balance is the rest, paid by the schedule.
  const down = reservation;
  const first = months.length ? toCents(months[0].amount) : 0;
  const balance = Math.max(0, price - down);
  // Names read in capitals in the contract, like the buyer's; the spouse is saved as typed.
  const spouse = input.buyer.spouse.toUpperCase();
  // A zero amount (no monthly payments yet) leaves the template's blank line, not "ZERO PESOS".
  const money = (name: string, cents: number) => ({
    [name]: cents ? amount(cents / 100) : "",
    [`${name}_words`]: cents ? amountInWords(cents / 100) : "",
  });
  return {
    buyer_name: input.buyer.name,
    // An empty field stays empty: nothing is guessed or drawn in.
    buyer_citizenship: input.buyer.citizenship,
    buyer_spouse: spouse,
    buyer_civil_status: civilStatusPhrase(input.buyer.civilStatus, spouse),
    // Templates write "…, Philippines" after the address, so an address ending in it would repeat.
    buyer_address: input.buyer.address.replace(/,?\s*Philippines\s*$/i, ""),
    buyer_phone: input.buyer.phone,
    buyer_email: input.buyer.email,
    buyer_tin: input.buyer.tin,
    unit_type: joined(input.units.map((unit) => unit.type)),
    unit_code: joined(input.units.map((unit) => unit.code)),
    units: unitsWithType(input.units),
    floor: joined(input.units.map((unit) => unit.floor)),
    floor_area: floorArea(input.units),
    ...money("price", price),
    ...money("price_net", net),
    // A bill with no VAT (0%, the default) is a VAT-exempt sale.
    vat_clause: toCents(input.bill.vatAmount)
      ? "inclusive of value-added tax (“VAT”)"
      : "VAT-exempt",
    ...money("reservation", reservation),
    ...money("down_payment", down),
    // No monthly payments on the schedule leaves the template's own wording.
    months: months.length ? String(months.length) : "",
    months_words: months.length ? numberInWords(months.length) : "",
    ...money("first_installment", first),
    // A balance of zero is an answer (the monthly payments cover the price): say so, unless
    // there is no price at all.
    ...(price
      ? { balance: amount(balance / 100), balance_words: amountInWords(balance / 100) }
      : money("balance", 0)),
    ...signingFields(input.signing),
    ...termFields(input.schedule, price, reservation),
    tower: input.tower ?? "",
    ...money("unit_price", toCents(input.unitPrice ?? "0")),
    has_vat: toCents(input.bill.vatAmount) ? "yes" : "",
    ...scheduleTable(
      input.schedule,
      toCents(input.bill.miscellaneousFee),
      toCents(input.bill.vatAmount),
      input.bill.miscOnBalance,
    ),
  };
}

const longDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * The payment schedule table: each payment the bill schedules (the units' share of the price),
 * the miscellaneous charges spread over the payments after the reservation as the computation
 * sheet does, the VAT in each, what each payment comes to, and the totals.
 */
function scheduleTable(
  rows: CtsInput["schedule"],
  misc: number,
  vat: number,
  miscOnBalance = false,
): {
  schedule: ScheduleLine[];
  schedule_total: string;
  schedule_net_total: string;
  schedule_vat_total: string;
  schedule_misc_total: string;
  schedule_grand_total: string;
} {
  const due = (on?: string) => (on ? longDate.format(new Date(`${on}T00:00:00Z`)) : "");
  const peso = (cents: number) => (cents ? amount(cents / 100) : "");
  // The MCC splits over the same rows as on the bill. A row carrying only MCC (a ₱0 monthly, or
  // a Balance kept for it) has no price part, but stays to show it.
  const shares = spreadMisc(rows, misc, miscOnBalance);
  const kept = rows.flatMap((row, index) =>
    toCents(row.amount) || shares[index] ? [{ row, share: shares[index] }] : [],
  );
  const paid = kept.map((entry) => entry.row);
  const spread = kept.map((entry) => entry.share);
  const total = paid.reduce((sum, row) => sum + toCents(row.amount), 0);
  const miscTotal = spread.reduce((sum, part) => sum + part, 0);
  // Each payment carries VAT in the price's proportion, the last one taking the rounding.
  const vats = paid.map((row) => (total ? Math.round((toCents(row.amount) * vat) / total) : 0));
  if (vats.length) vats[vats.length - 1] += vat - vats.reduce((sum, part) => sum + part, 0);
  return {
    schedule: paid.map((row, index) => ({
      // The contract calls the reservation payment the Deposit.
      label: row.label === "Reservation" ? "Deposit" : row.label,
      due: due(row.dueOn),
      amount: amount(toCents(row.amount) / 100),
      net: amount((toCents(row.amount) - vats[index]) / 100),
      vat: peso(vats[index]),
      misc: peso(spread[index]),
      total: amount((toCents(row.amount) + spread[index]) / 100),
    })),
    schedule_total: peso(total),
    schedule_net_total: peso(paid.length ? total - vat : 0),
    schedule_vat_total: peso(paid.length ? vat : 0),
    schedule_misc_total: peso(miscTotal),
    schedule_grand_total: peso(total + miscTotal),
  };
}

/**
 * The payment terms as a Contract to Sell states them: when the reservation is due, the equity
 * (the monthly payments added up) and when it starts and ends, and the loan takeout balance left
 * after both. Empty where the schedule has no such payments.
 */
function termFields(schedule: CtsInput["schedule"], price: number, reservation: number) {
  const due = (on?: string) => (on ? longDate.format(new Date(`${on}T00:00:00Z`)) : "");
  const months = schedule.filter((row) => row.label !== "Reservation" && row.label !== "Balance");
  const equity = months.reduce((sum, row) => sum + toCents(row.amount), 0);
  const loan = Math.max(0, price - reservation - equity);
  return {
    reservation_date: due(schedule.find((row) => row.label === "Reservation")?.dueOn),
    equity: equity ? amount(equity / 100) : "",
    equity_words: equity ? amountInWords(equity / 100) : "",
    first_due: due(months[0]?.dueOn),
    last_due: due(months.at(-1)?.dueOn),
    loan_balance: price && loan ? amount(loan / 100) : "",
    loan_balance_words: price && loan ? amountInWords(loan / 100) : "",
  };
}

function signingFields({ on, place }: CtsInput["signing"]) {
  const [year, month, day] = on.split("-").map(Number);
  return {
    signing_day: ordinal(day),
    signing_month: MONTHS[month - 1] ?? "",
    signing_year: String(year),
    signing_place: place,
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

/**
 * The template with every `{field}` filled in, as a Word file. For the in-app preview, each table's
 * placement is also written the way the preview library reads it (it ignores Word's indent and
 * centring), so tables sit where Word puts them; the Word download stays as Word writes it.
 */
export function fillCts(
  template: Uint8Array,
  fields: Record<string, string | readonly Record<string, string>[]>,
  { preview = false }: { preview?: boolean } = {},
): Buffer {
  const doc = compile(template);
  doc.render(fields);
  if (preview) {
    const zip = doc.getZip();
    const xml = zip.file("word/document.xml")!.asText();
    const pageWidth = Number(xml.match(/<w:pgSz w:w="(\d+)"/)?.[1] ?? 12240);
    const margins = xml.match(/<w:pgMar [^>]*w:right="(\d+)"[^>]*w:left="(\d+)"/);
    const textWidth = pageWidth - Number(margins?.[1] ?? 1440) - Number(margins?.[2] ?? 1440);
    zip.file(
      "word/document.xml",
      xml
        .replace(
          /<w:tblInd w:w="(\d+)" w:type="dxa"\/>/g,
          (_, width: string) => `<w:tblInd w:w="${width}" w:start="${width}" w:type="dxa"/>`,
        )
        // A centred table of known width: the indent that centres it in the text area.
        .replace(/<w:tblPr>(?:(?!<\/w:tblPr>)[\s\S])*<\/w:tblPr>/g, (props) => {
          const width = props.match(/<w:tblW w:w="(\d+)" w:type="dxa"\/>/)?.[1];
          if (!width || !props.includes('<w:jc w:val="center"/>') || props.includes("<w:tblInd"))
            return props;
          const start = Math.max(0, Math.round((textWidth - Number(width)) / 2));
          return props.replace(
            "</w:tblPr>",
            `<w:tblInd w:w="${start}" w:start="${start}" w:type="dxa"/></w:tblPr>`,
          );
        }),
    );
  }
  return doc.toBuffer();
}
