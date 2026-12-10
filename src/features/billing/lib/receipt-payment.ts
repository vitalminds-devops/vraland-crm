import { toCents } from "@/lib/utils/money";

const cents = (value: string | number | null | undefined) => toCents(value ?? 0) ?? 0;

/**
 * The payments an AR becomes on its opportunity's bill: one for each line it paid for (its units
 * and parking, never a House improvement line), the amount shared by each line's own reservation
 * fee, else by price; the last share takes any rounding. With none of its lines on the bill, it
 * goes whole on the first. The bank, branch and the AR's notes go in each payment's notes.
 */
export function receiptPayments(
  receipt: {
    amount: string;
    paidOn: string;
    method: string;
    classification: string;
    referenceNo: string | null;
    notes: string | null;
    unitIds: readonly string[];
    parkingSlotIds: readonly string[];
    fields: Record<string, string>;
  },
  billId: string,
  lines: readonly {
    id: string;
    unitId: string | null;
    parkingSlotId?: string | null;
    houseImprovement?: boolean;
    unitPrice?: string | null;
    reservationFee?: string | null;
  }[],
) {
  // The reservation is for the units and parking, so never a House improvement line.
  const own = lines.filter((line) => !line.houseImprovement);
  const paidFor = own.filter(
    (line) =>
      (line.unitId && receipt.unitIds.includes(line.unitId)) ||
      (line.parkingSlotId && receipt.parkingSlotIds.includes(line.parkingSlotId)),
  );
  const targets = paidFor.length ? paidFor : own.slice(0, 1);
  const total = cents(receipt.amount);
  const fees = targets.map((line) => cents(line.reservationFee));
  const weights = fees.every((fee) => fee > 0)
    ? fees
    : targets.map((line) => cents(line.unitPrice));
  const whole = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = targets.map((_, index) =>
    whole ? Math.floor((total * weights[index]) / whole) : index === 0 ? total : 0,
  );
  if (shares.length)
    shares[shares.length - 1] += total - shares.reduce((sum, share) => sum + share, 0);
  const base = {
    billId,
    paidOn: receipt.paidOn,
    method: receipt.method,
    classification: receipt.classification,
    referenceNo: receipt.referenceNo ?? "",
    notes: ["From AR", receipt.fields.bank, receipt.fields.branch, receipt.notes]
      .filter(Boolean)
      .join(" · "),
  };
  // A bill from before lines takes the AR whole, with no line.
  if (!targets.length) return [{ ...base, billItemId: undefined, amount: receipt.amount }];
  return targets.flatMap((line, index) =>
    shares[index] > 0
      ? [{ ...base, billItemId: line.id, amount: (shares[index] / 100).toFixed(2) }]
      : [],
  );
}
