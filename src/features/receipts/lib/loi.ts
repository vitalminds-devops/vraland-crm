/** Every `{field}` an LOI template can use, with what it holds, for the Templates list. */
export const LOI_FIELDS = [
  ["date", "Date of the buyer's AR"],
  ["buyer_name", "Buyer (Last, First Middle)"],
  ["unit_count", "Number of units"],
  ["unit_types", "Unit types, as 2BR"],
  ["two_br_mark", "★ when a unit is a 2BR"],
  ["three_br_mark", "★ when a unit is a 3BR"],
  ["floor", "Floor"],
  ["unit_numbers", "Unit identifiers, as 412, 413; for parking alone, as Parking B10"],
  ["amount", "Reservation fee, as 15,000.00"],
  ["cash_mark", "★ when paid in cash"],
  ["check_mark", "★ when paid by check"],
  ["check_bank", "Bank, for a check"],
  ["check_branch", "Branch, for a check"],
  ["check_number", "Check number (the AR's invoice no.), for a check"],
  ["check_date", "Date paid, for a check"],
  ["check_amount", "Amount, for a check"],
] as const;

const distinct = (values: readonly (string | null)[]) =>
  [...new Set(values.filter((value): value is string => !!value))].join(", ");

/**
 * The LOI's fields, from the buyer's AR (its filled fields, method and invoice no.) and the units
 * it was for. The check details show only for a check; anything unknown stays empty.
 */
export function loiFields(input: {
  method: string;
  referenceNo: string | null;
  /** The AR's own fields, as it was generated. */
  receipt: Record<string, string>;
  units: readonly { type: string | null; code: string; floor: string | null }[];
}): Record<(typeof LOI_FIELDS)[number][0], string> {
  const { receipt, units } = input;
  const isType = (size: string) =>
    units.some((unit) => unit.type?.replace(/\s/g, "").toUpperCase().startsWith(size));
  const check = input.method === "check";
  return {
    date: receipt.date ?? "",
    buyer_name: receipt.buyer_name ?? "",
    unit_count: units.length ? String(units.length) : "",
    unit_types: distinct(units.map((unit) => unit.type)),
    two_br_mark: isType("2BR") ? "★" : "",
    three_br_mark: isType("3BR") ? "★" : "",
    floor: distinct(units.map((unit) => unit.floor)),
    // A parking-only reservation names its slot, from its AR.
    unit_numbers: units.length
      ? units.map((unit) => unit.code).join(", ")
      : receipt.parking
        ? `Parking ${receipt.parking}`
        : "",
    amount: receipt.amount ?? "",
    cash_mark: input.method === "cash" ? "★" : "",
    check_mark: check ? "★" : "",
    check_bank: check ? (receipt.bank ?? "") : "",
    check_branch: check ? (receipt.branch ?? "") : "",
    check_number: check ? (input.referenceNo ?? "") : "",
    check_date: check ? (receipt.payment_date ?? "") : "",
    check_amount: check ? (receipt.amount ?? "") : "",
  };
}
