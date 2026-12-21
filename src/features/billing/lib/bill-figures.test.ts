import { expect, it } from "vitest";
import { addressLines, detailItems } from "./bill-figures";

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
