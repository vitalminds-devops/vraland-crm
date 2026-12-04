import { expect, it } from "vitest";

import { isParkingFloor, isParkingLine, splitLines } from "./parking-lines";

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
