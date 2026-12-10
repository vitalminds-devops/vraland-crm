import { toCents } from "@/lib/utils/money";

type Fees = { reservationFee: string | null; monthlyAmortization: string | null };

export type EstimateLine = {
  key: string;
  kind: "Unit" | "House improvement" | "Parking";
  label: string;
  /** The unit's type, e.g. 2BR. */
  detail: string | null;
  price: number;
  reservationFee: number | null;
  monthlyAmortization: number | null;
};

const cents = (value: string | null) => (value === null ? null : toCents(value));

/**
 * Move to Opportunity's Expected amount, a line per unit, its House improvement and parking slot,
 * each with its price, reservation fee and monthly amortization (in cents; null when none is set),
 * and their totals.
 */
export function estimateLines(input: {
  selectedUnits: readonly ({
    id: string;
    code: string;
    type: string | null;
    price: string;
    houseImprovement: ({ price: string } & Fees) | null;
  } & Fees)[];
  selectedSlots: readonly ({ id: string; code: string; price: string | null } & Fees)[];
}) {
  const line = (
    key: string,
    kind: EstimateLine["kind"],
    label: string,
    detail: string | null,
    item: { price: string | null } & Fees,
  ): EstimateLine => ({
    key,
    kind,
    label,
    detail,
    price: toCents(item.price ?? "0"),
    reservationFee: cents(item.reservationFee),
    monthlyAmortization: cents(item.monthlyAmortization),
  });
  const lines = [
    ...input.selectedUnits.flatMap((unit) => [
      line(unit.id, "Unit", `Unit ${unit.code}`, unit.type, unit),
      ...(unit.houseImprovement
        ? [
            line(
              `${unit.id}-hi`,
              "House improvement",
              `House improvement · Unit ${unit.code}`,
              null,
              unit.houseImprovement,
            ),
          ]
        : []),
    ]),
    ...input.selectedSlots.map((slot) =>
      line(slot.id, "Parking", `Parking ${slot.code}`, null, slot),
    ),
  ];
  const sum = (pick: (line: EstimateLine) => number | null) =>
    lines.reduce((total, each) => total + (pick(each) ?? 0), 0);
  return {
    lines,
    total: {
      price: sum((each) => each.price),
      reservationFee: sum((each) => each.reservationFee),
      monthlyAmortization: sum((each) => each.monthlyAmortization),
    },
  };
}
