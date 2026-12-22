import { toAmount, toCents } from "@/lib/utils/money";
import { lineVat } from "@/features/billing/lib/vat";

export type RebillInput = {
  units: {
    id: string;
    code: string;
    price: string;
    /** Its type's House improvement, billed on its own line after the unit's; null for none. */
    houseImprovement?: {
      price: string;
      reservationFee: string | null;
      monthlyAmortization: string | null;
    } | null;
  }[];
  /** "Tower 2 · Fairfield Heights", appended to each unit line. */
  place: string;
  buildingTitle: string;
  /** Each parking slot's identifier and price; one bill line each. */
  slots: { id: string; code: string; price: string }[];
  previous: { itemsTotal: string; miscellaneousFee: string; reservationDiscount: string };
  /** The bill's current lines: a unit or slot already billed keeps its price and fee. */
  keep?: readonly {
    /** The line's id, so a kept unit or slot stays the same line with its payments and schedule. */
    id?: string;
    unitLabel: string;
    unitPrice: string;
    miscellaneousFee: string;
    vatRate?: string;
    unitId?: string | null;
    parkingSlotId?: string | null;
    houseImprovement?: boolean;
  }[];
  paid: number;
};

/** Whether a new pick differs from the opportunity's current one (property, units or parking). */
export function selectionChanged(
  before: {
    propertyId: string | null;
    unitIds: readonly string[];
    parkingSlotIds: readonly string[];
  },
  after: { propertyId: string; unitIds: readonly string[]; parkingSlotIds: readonly string[] },
): boolean {
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((id) => b.includes(id));
  return (
    before.propertyId !== after.propertyId ||
    !same(before.unitIds, after.unitIds) ||
    !same(before.parkingSlotIds, after.parkingSlotIds)
  );
}

/** Whether the bill lacks a picked unit or slot, as when its line was removed by Edit bill. */
export function billMissesPick(
  lines: readonly { unitId?: string | null; parkingSlotId?: string | null }[],
  after: { unitIds: readonly string[]; parkingSlotIds: readonly string[] },
): boolean {
  // Lines saved before lines knew their unit carry no unitId; those match by label in rebuildBill.
  const legacy = lines.some((line) => !line.unitId && !line.parkingSlotId);
  return (
    after.parkingSlotIds.some((id) => !lines.some((line) => line.parkingSlotId === id)) ||
    (!legacy && after.unitIds.some((id) => !lines.some((line) => line.unitId === id)))
  );
}

/**
 * The bill lines for an opportunity's new units and parking, one line each. Units and slots
 * already on the bill keep the price and fee they were billed at (found by the unit or slot, or by
 * label on lines saved before lines knew it), so a price change since never reprices a sale;
 * new units take today's price and the old bill's miscellaneous fee rate, new parking none; kept
 * lines keep their VAT rate, new ones start at 0. The reservation discount stays, and the total may not fall below what is paid.
 */
export function rebuildBill(input: RebillInput) {
  const oldPrice = Number(input.previous.itemsTotal);
  const miscRate = oldPrice > 0 ? Number(input.previous.miscellaneousFee) / oldPrice : 0;
  const keep = input.keep ?? [];
  const taken = new Set<(typeof keep)[number]>();
  const line = (
    ref: {
      unitId: string | null;
      parkingSlotId: string | null;
      houseImprovement: boolean;
      reservationFee: string | null;
      monthlyAmortization: string | null;
    },
    unitLabel: string,
    price: number,
    fee: number,
  ) => {
    // A unit's own line and its House improvement line are kept apart.
    const free = keep.filter((k) => !taken.has(k));
    const kept =
      free.find((k) =>
        ref.unitId
          ? k.unitId === ref.unitId && Boolean(k.houseImprovement) === ref.houseImprovement
          : k.parkingSlotId === ref.parkingSlotId,
      ) ?? free.find((k) => !k.unitId && !k.parkingSlotId && k.unitLabel === unitLabel);
    if (kept) taken.add(kept);
    return kept
      ? {
          ...ref,
          id: kept.id,
          unitLabel,
          price: Number(kept.unitPrice),
          fee: Number(kept.miscellaneousFee),
          vatRate: Number(kept.vatRate ?? 0),
        }
      : { ...ref, id: undefined, unitLabel, price, fee, vatRate: 0 };
  };
  const plain = { houseImprovement: false, reservationFee: null, monthlyAmortization: null };
  const priced = [
    ...input.units.flatMap((unit) => {
      const price = Number(unit.price);
      const own = line(
        { unitId: unit.id, parkingSlotId: null, ...plain },
        `Unit ${unit.code} · ${input.place}`,
        price,
        toCents(price * miscRate) / 100,
      );
      const extra = unit.houseImprovement;
      return extra
        ? [
            own,
            line(
              {
                unitId: unit.id,
                parkingSlotId: null,
                houseImprovement: true,
                reservationFee: extra.reservationFee,
                monthlyAmortization: extra.monthlyAmortization,
              },
              `House improvement · Unit ${unit.code} · ${input.place}`,
              Number(extra.price),
              0,
            ),
          ]
        : [own];
    }),
    ...input.slots.map((slot) =>
      line(
        { unitId: null, parkingSlotId: slot.id, ...plain },
        `Parking ${slot.code} · ${input.buildingTitle}`,
        Number(slot.price),
        0,
      ),
    ),
  ];

  const itemsTotal = priced.reduce((sum, line) => sum + line.price, 0);
  const miscellaneousFee = priced.reduce((sum, line) => sum + line.fee, 0);
  const vatAmount = priced.reduce((sum, line) => sum + lineVat(line.price, line.vatRate), 0);
  const discount = Number(input.previous.reservationDiscount);
  if (discount > itemsTotal) return { error: "discount" as const };
  if (itemsTotal - discount + vatAmount + miscellaneousFee < input.paid)
    return { error: "below-paid" as const };

  return {
    itemsLabel: priced
      .map((line) => line.unitLabel)
      .join(" + ")
      .slice(0, 220),
    itemsTotal: toAmount(itemsTotal),
    // What the opportunity is worth as billed: its parking and House improvement parts of it.
    parkingTotal: toAmount(
      priced.filter((line) => line.parkingSlotId).reduce((sum, line) => sum + line.price, 0),
    ),
    houseImprovementTotal: toAmount(
      priced.filter((line) => line.houseImprovement).reduce((sum, line) => sum + line.price, 0),
    ),
    miscellaneousFee: toAmount(miscellaneousFee),
    vatAmount: toAmount(vatAmount),
    lines: priced.map((line) => ({
      /** Set for a line already on the bill: it is updated in place, never re-created. */
      id: line.id,
      unitId: line.unitId,
      parkingSlotId: line.parkingSlotId,
      houseImprovement: line.houseImprovement,
      reservationFee: line.reservationFee,
      monthlyAmortization: line.monthlyAmortization,
      unitLabel: line.unitLabel,
      unitPrice: toAmount(line.price),
      miscellaneousFee: toAmount(line.fee),
      vatRate: toAmount(line.vatRate),
    })),
  };
}
