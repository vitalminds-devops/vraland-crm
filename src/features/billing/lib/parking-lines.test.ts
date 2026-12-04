import { expect, it } from "vitest";

import { isParkingFloor, isParkingLine, splitLines, splitSchedule } from "./parking-lines";

it("tells parking floors by name", () => {
  expect(isParkingFloor("Parking")).toBe(true);
  expect(isParkingFloor("Basement parking")).toBe(true);
  expect(isParkingFloor("2nd Floor")).toBe(false);
  expect(isParkingFloor(null)).toBe(false);
});

it("splits a bill into units and parking with their totals", () => {
  const split = splitLines([
    { unitPrice: "3000000", parking: false },
    { unitPrice: "3000000" },
    { unitPrice: "800000", parking: true },
  ]);
  expect(split.units).toHaveLength(2);
  expect(split.parking).toHaveLength(1);
  expect(split.unitsTotal).toBe(600_000_000);
  expect(split.parkingTotal).toBe(80_000_000);
});

it("calls a slot, a unit on a parking floor, or an old Parking line parking", () => {
  expect(isParkingLine({ unitLabel: "Parking P1", parkingSlotId: "slot" })).toBe(true);
  expect(isParkingLine({ unitLabel: "Unit 117", unitId: "u", floor: "Parking" })).toBe(true);
  expect(isParkingLine({ unitLabel: "Unit 2A", unitId: "u", floor: "2nd Floor" })).toBe(false);
  expect(isParkingLine({ unitLabel: "Parking (2 slots) · Tower 1" })).toBe(true);
  expect(isParkingLine({ unitLabel: "Parkview Tower" })).toBe(false);
});

it("splits each payment by the units' and parking's share of the price, adding up exactly", () => {
  const lines = [
    { unitPrice: "9000000", parking: false },
    { unitPrice: "3000000", parking: true },
  ];
  const split = splitSchedule(
    [{ amount: "60000" }, { amount: "20000" }, { amount: "80000" }, { amount: "1" }],
    lines,
  );
  expect(split.slice(0, 3)).toEqual([
    { units: 4_500_000, parking: 1_500_000 },
    { units: 1_500_000, parking: 500_000 },
    { units: 6_000_000, parking: 2_000_000 },
  ]);
  const units = split.reduce((sum, row) => sum + row.units, 0);
  expect(units).toBe(Math.round(16_000_100 * 0.75));
  // Without parking, every payment is the units'.
  expect(splitSchedule([{ amount: "100" }], [{ unitPrice: "5" }])).toEqual([
    { units: 10_000, parking: 0 },
  ]);
});
