import { expect, it } from "vitest";
import { estimateLines } from "./estimate-lines";

it("lists each unit, its House improvement and each slot with their fees, and totals them", () => {
  const { lines, total } = estimateLines({
    selectedUnits: [
      {
        id: "u1",
        code: "2C",
        type: "2BR",
        price: "1800000",
        reservationFee: "15000",
        monthlyAmortization: "11000",
        houseImprovement: { price: "500000", reservationFee: null, monthlyAmortization: "9166.67" },
      },
    ],
    selectedSlots: [
      { id: "p1", code: "P1", price: "350000", reservationFee: "5000", monthlyAmortization: null },
    ],
  });
  expect(lines.map((line) => [line.kind, line.label, line.detail])).toEqual([
    ["Unit", "Unit 2C", "2BR"],
    ["House improvement", "House improvement · Unit 2C", null],
    ["Parking", "Parking P1", null],
  ]);
  // A fee that isn't set stays empty, not zero.
  expect(lines[1].reservationFee).toBeNull();
  expect(total).toEqual({
    price: 265_000_000,
    reservationFee: 2_000_000,
    monthlyAmortization: 2_016_667,
  });
});
