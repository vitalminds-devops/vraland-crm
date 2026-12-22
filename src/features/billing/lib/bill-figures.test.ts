import { expect, it } from "vitest";
import { addressLines, detailItems, payableSections } from "./bill-figures";

it("lists units and parking in bill order, House improvement only under its unit", () => {
  const items = detailItems(
    [
      { id: "a", unitLabel: "Unit 5C", unitId: "u1" },
      { id: "b", unitLabel: "Unit 106", unitId: "u1", parking: true },
      { id: "c", unitLabel: "House improvement", unitId: "u1", houseImprovement: true },
      { id: "d", unitLabel: "Unit 5D", unitId: "u2" },
    ],
    (label) => label,
  );
  // Units first, then parking; a slot on a Parking floor is named Slot, not Unit.
  expect(items.map((item) => [item.label, item.kind, item.houseImprovement])).toEqual([
    ["Unit 5C", "Unit", true],
    ["Unit 5D", "Unit", false],
    ["Slot 106", "Parking", false],
  ]);
});

it("splits an address over two lines", () => {
  expect(addressLines("Purok 1, Liboron, Catigbian, Bohol, 6343, Philippines")).toEqual([
    "Purok 1, Liboron",
    "Catigbian, Bohol, 6343",
  ]);
  expect(addressLines("Bohol")).toEqual(["Bohol"]);
  expect(addressLines(null)).toEqual([]);
});

it("suggests a line's monthly payment from its schedule, the quote only as a fallback", () => {
  const section = (schedule: { label: string; dueOn: string; amount: string }[]) =>
    ({
      id: "line",
      label: "Unit 5C · Tower2",
      parking: false,
      total: "100000",
      paid: "0",
      reservationFee: "15000",
      monthlyAmortization: "5000",
      schedule,
    }) as unknown as Parameters<typeof payableSections>[1][number];
  const bill = { billId: "bill", payments: [] } as unknown as Parameters<typeof payableSections>[0];
  const scheduled = [
    { label: "Reservation", dueOn: "2026-12-22", amount: "15000.00" },
    { label: "Month 1", dueOn: "2027-01-22", amount: "19833.89" },
  ];
  expect(payableSections(bill, [section(scheduled)])[0].suggested.monthly).toBe("19833.89");
  expect(payableSections(bill, [section([])])[0].suggested.monthly).toBe("5000.00");
});
