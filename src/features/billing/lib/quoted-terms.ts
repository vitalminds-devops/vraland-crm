import { toAmount, toCents } from "@/lib/utils/money";

/** One row of what an opportunity was quoted: its price, reservation fee and monthly amortization. */
export type QuotedRow = {
  label: string;
  price: string | null;
  reservationFee: string | null;
  monthlyAmortization: string | null;
};

const amount = (value: number | null) => toAmount(value === null ? null : value / 100);

/**
 * The units' share of a reservation fee that includes parking: the total less the parking fee.
 * Null when nothing is left (only parking sets a fee), so it shows as "—", not ₱0.00.
 */
export function unitsReservationFee(
  total: string | null | undefined,
  parking: string | null | undefined,
): string | null {
  const units = (toCents(total) ?? 0) - (toCents(parking) ?? 0);
  return toCents(total) === null || units <= 0 ? null : amount(units);
}

/**
 * The quoted price and reservation fee, split into units, parking and House improvement with
 * their totals. The opportunity saves the total price, the parking price, the total fee and the
 * parking fee; the units' share of each is what is left. House improvement is billed on lines of
 * its own, so its figures come from those lines and add to the total.
 */
export function quotedTerms(input: {
  amount: string | null;
  parkingAmount: string | null;
  reservationFee: string | null;
  parkingReservationFee: string | null;
  monthlyAmortization: string | null;
  parkingMonthlyAmortization: string | null;
  /**
   * The House improvement part already inside `amount`, as opportunities quoted since it existed
   * save it; null on older ones, whose `amount` leaves it out.
   */
  houseImprovementAmount?: string | null;
  /** The House improvement lines' price, reservation fee and monthly amortization, added up. */
  houseImprovement?: {
    price: number | string;
    reservationFee: number | string;
    monthlyAmortization: number | string;
  } | null;
}): { rows: QuotedRow[]; hasParking: boolean } {
  const total = toCents(input.amount);
  const parking = toCents(input.parkingAmount) ?? 0;
  const feeTotal = toCents(input.reservationFee);
  const parkingFee = toCents(input.parkingReservationFee) ?? 0;
  const parkingMonthly = toCents(input.parkingMonthlyAmortization) ?? 0;
  const hasParking = parking > 0 || parkingFee > 0 || parkingMonthly > 0;
  const improvement = {
    price: toCents(input.houseImprovement?.price ?? 0) ?? 0,
    fee: toCents(input.houseImprovement?.reservationFee ?? 0) ?? 0,
    monthly: toCents(input.houseImprovement?.monthlyAmortization ?? 0) ?? 0,
  };
  // Quoted since House improvement existed: its price is in the total, so Units leaves it out.
  const quotedImprovement = toCents(input.houseImprovementAmount) ?? 0;
  if (quotedImprovement > 0) improvement.price = quotedImprovement;
  const hasImprovement = improvement.price > 0;
  const unitsPrice = total === null ? 0 : total - parking - quotedImprovement;
  const plus = (value: number | null, extra: number) =>
    value === null && !extra ? null : (value ?? 0) + extra;
  const units: QuotedRow = {
    label: "Units",
    price: amount(unitsPrice > 0 ? unitsPrice : null),
    reservationFee: unitsReservationFee(input.reservationFee, input.parkingReservationFee),
    monthlyAmortization: unitsReservationFee(
      input.monthlyAmortization,
      input.parkingMonthlyAmortization,
    ),
  };
  const parts: QuotedRow[] = [
    // Parking or House improvement alone is a sale too: no Units row of blanks then.
    ...(units.price ||
    units.reservationFee ||
    units.monthlyAmortization ||
    !(hasParking || hasImprovement)
      ? [units]
      : []),
    ...(hasParking
      ? [
          {
            label: "Parking",
            price: amount(parking),
            reservationFee: amount(parkingFee || null),
            monthlyAmortization: amount(parkingMonthly || null),
          },
        ]
      : []),
    ...(hasImprovement
      ? [
          {
            label: "House improvement",
            price: amount(improvement.price),
            reservationFee: amount(improvement.fee || null),
            monthlyAmortization: amount(improvement.monthly || null),
          },
        ]
      : []),
  ];
  return {
    hasParking,
    // A total only adds something when there are two parts or more.
    rows:
      parts.length > 1
        ? [
            ...parts,
            {
              label: "Total",
              price: amount(quotedImprovement ? total : plus(total, improvement.price)),
              reservationFee: amount(plus(feeTotal, improvement.fee)),
              monthlyAmortization: amount(
                plus(toCents(input.monthlyAmortization), improvement.monthly),
              ),
            },
          ]
        : parts,
  };
}
