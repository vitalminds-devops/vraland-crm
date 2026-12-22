import { formatContactName } from "@/features/contacts/lib/helpers";
import { toCents } from "@/lib/utils/money";
import type { getDealBilling } from "../queries/billing.queries";
import { miscRates } from "./bill-lines";
import { monthlyDue } from "./computation-sheet";
import { peso } from "./format";
import { soldHeading, splitLines } from "./parking-lines";
import { paymentSuggestions } from "./payment-suggestions";
import { quotedTerms } from "./quoted-terms";
import { lineVat, vatRates } from "./vat";

export type DealBill = NonNullable<Awaited<ReturnType<typeof getDealBilling>>>;
export type BillFigures = ReturnType<typeof billFigures>;

/** What the bill page shows, worked out once from the deal's bill. */
export function billFigures(bill: DealBill) {
  const applicant = bill.applicantDetails;
  const leadName =
    applicant.firstName || applicant.lastName ? formatContactName(applicant) : bill.title;
  const total = Number(bill.total ?? 0);
  const balance = total - Number(bill.paid);
  const sellingPrice = bill.lines.reduce((sum, line) => sum + Number(line.unitPrice), 0);
  // Units, House improvement and parking each get their own group and subtotal; a bill of one
  // kind lists its lines with no group heading.
  const split = splitLines(bill.lines);
  const sumOf = (lines: DealBill["lines"]) =>
    lines.reduce((sum, line) => sum + Number(line.unitPrice || 0), 0);
  const kinds = [
    { name: "Units", lines: split.units.filter((line) => !line.houseImprovement) },
    { name: "House improvement", lines: split.units.filter((line) => line.houseImprovement) },
    { name: "Parking", lines: split.parking },
  ].filter((group) => group.lines.length);
  const groups =
    kinds.length > 1
      ? kinds.map((group) => ({ ...group, total: sumOf(group.lines) }))
      : [{ name: "", lines: bill.lines, total: sellingPrice }];
  const discount = Number(bill.reservationDiscount ?? 0);
  // Line labels repeat the project, which already has its own row.
  const shortLabel = (label: string) =>
    label
      .split(" · ")
      .filter((part) => part && part !== bill.developmentName)
      .join(" · ");
  const strip = (label: string) =>
    label
      .split(" · ")
      .filter(
        (part) =>
          part &&
          part !== bill.developmentName &&
          part !== bill.propertyTitle &&
          part !== "House improvement",
      )
      .join(" · ") || label;
  const items = detailItems(bill.lines, strip);
  // Named by what the bill sells, so parking alone never reads "Unit".
  const hasUnits = split.units.length > 0 || (!bill.lines.length && Boolean(bill.unitCode));
  const hasParkingLines = split.parking.length > 0 || Number(bill.parkingAmount) > 0;
  const paidPercent = total > 0 ? Math.min(100, (Number(bill.paid) / total) * 100) : 0;
  const sections = bill.sections.map((section) => ({
    ...section,
    label: shortLabel(section.label),
  }));
  return {
    leadName,
    balance,
    total,
    sellingPrice,
    split,
    groups,
    discount,
    netPrice: sellingPrice - discount,
    miscFee: bill.lines.reduce((sum, line) => sum + Number(line.miscellaneousFee), 0),
    vat: bill.lines.reduce((sum, line) => sum + lineVat(line.unitPrice, line.vatRate), 0),
    rates: vatRates(bill.lines),
    // Each line's own MCC rate (as VAT shows its rates), not the total over the whole price.
    miscRate: miscRates(bill.lines),
    address: applicant.completeAddress,
    addressLines: addressLines(applicant.completeAddress),
    itemsCount: [
      items.filter((item) => item.kind === "Unit").length,
      items.filter((item) => item.kind === "Parking").length,
    ]
      .map((count, index) =>
        count ? (index ? `${count} parking` : `${count} unit${count > 1 ? "s" : ""}`) : "",
      )
      .filter(Boolean)
      .join(" · "),
    shortLabel,
    // The bill's units, one per line, or the deal's own unit before a bill exists.
    unitLabel:
      bill.lines.map((line) => shortLabel(line.unitLabel)).join("\n") ||
      [bill.unitCode, bill.propertyTitle].filter(Boolean).join(" · "),
    items,
    itemsHeading: soldHeading(hasUnits, hasParkingLines, bill.lines.length > 1),
    // The whole bill's monthly amount, in cents: every unit's, parking slot's and House
    // improvement's, not only the units' quoted figure, with the MCC when it is paid monthly.
    monthlyTotal: bill.sections.length
      ? bill.sections.reduce((sum, section) => sum + monthlyDue(section), 0)
      : (toCents(bill.monthlyAmortization) ?? 0),
    paidPercent,
    broker: bill.brokerFirstName
      ? `${bill.brokerFirstName} ${bill.brokerLastName}`
      : "No team lead",
    sections,
    // Remounted when Add or change unit re-bills, so the form shows the new lines.
    linesKey: bill.lines.map((line) => line.id ?? line.unitLabel).join(),
  };
}

/** What the opportunity was quoted when its units and parking were chosen, split by kind. */
export function billQuote(bill: DealBill) {
  const quoted = quotedTerms({
    amount: bill.amount,
    parkingAmount: bill.parkingAmount,
    reservationFee: bill.reservationFee,
    parkingReservationFee: bill.parkingReservationFee,
    monthlyAmortization: bill.monthlyAmortization,
    parkingMonthlyAmortization: bill.parkingMonthlyAmortization,
    houseImprovementAmount: bill.houseImprovementAmount,
    // House improvement is billed on its own lines; their figures add to the quote.
    houseImprovement: bill.lines
      .filter((line) => line.houseImprovement)
      .reduce(
        (sum, line) => ({
          price: sum.price + Number(line.unitPrice || 0),
          reservationFee: sum.reservationFee + Number(line.reservationFee || 0),
          monthlyAmortization: sum.monthlyAmortization + Number(line.monthlyAmortization || 0),
        }),
        { price: 0, reservationFee: 0, monthlyAmortization: 0 },
      ),
  });
  return quoted.rows.some((row) => row.price || row.reservationFee || row.monthlyAmortization)
    ? quoted
    : null;
}

/** What Record payment offers: each unit or parking slot that still owes something. */
export function payableSections(bill: DealBill, sections: BillFigures["sections"]) {
  return sections.flatMap((section) => {
    const owed = Number(section.total) - Number(section.paid);
    if (owed <= 0) return [];
    // House improvement sits in its unit's group; parking has its own.
    const improvement = section.label.startsWith("House improvement · ");
    const group = section.parking
      ? "Parking"
      : improvement
        ? section.label.slice("House improvement · ".length)
        : section.label;
    return [
      {
        id: section.id,
        group,
        billId: bill.billId!,
        billItemId: section.id,
        label: `${section.label} · ${peso(owed)}`,
        balance: String(owed),
        suggested: paymentSuggestions({
          reservationFee: section.reservationFee,
          // The line's own schedule decides a month's payment (MCC included); the quote is a
          // fallback for a line with no monthly rows yet.
          monthlyAmortization:
            section.schedule.find((row) => /^Month /.test(row.label))?.amount ??
            section.monthlyAmortization,
          balance: owed,
          payments: bill.payments.filter((payment) => payment.billItemId === section.id),
        }),
      },
    ];
  });
}

/**
 * Each unit and parking slot in bill order, a unit marked when the bill has a House improvement
 * line for it. House improvement lines are not items of their own.
 */
export function detailItems(
  lines: readonly {
    id?: string;
    unitLabel: string;
    unitId?: string | null;
    parking?: boolean;
    houseImprovement?: boolean;
  }[],
  label: (unitLabel: string) => string,
) {
  const items = lines.flatMap((line, index) =>
    line.houseImprovement
      ? []
      : [
          {
            key: line.id ?? String(index),
            // A slot is named as Properties names parking, whatever floor it sits on.
            label: line.parking
              ? label(line.unitLabel).replace(/^(Unit|Parking)\s+/i, "Slot ")
              : label(line.unitLabel),
            kind: line.parking ? ("Parking" as const) : ("Unit" as const),
            houseImprovement:
              !line.parking &&
              Boolean(line.unitId) &&
              lines.some((other) => other.houseImprovement && other.unitId === line.unitId),
          },
        ],
  );
  // Units first, then parking, each in bill order.
  return [
    ...items.filter((item) => item.kind === "Unit"),
    ...items.filter((item) => item.kind === "Parking"),
  ];
}

/**
 * An address on up to two lines: street and barangay, then city, province and postal code, without
 * the country.
 * shortcut: splits the one saved address text by commas, the last three parts on line two; use
 * the address fields once the bill keeps them apart.
 */
export function addressLines(address: string | null | undefined): string[] {
  // As the CTS does: the country goes without saying.
  const parts = (address ?? "")
    .replace(/,?\s*Philippines\s*$/i, "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const cut = Math.max(1, parts.length - 3);
  return [parts.slice(0, cut).join(", "), parts.slice(cut).join(", ")].filter(Boolean);
}
