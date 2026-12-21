import { expect, it } from "vitest";
import { addressLines, detailItems } from "./bill-figures";

it("lists units and parking in bill order, House improvement only under its unit", () => {
  const items = detailItems(
    [
      { id: "a", unitLabel: "Unit 5C", unitId: "u1" },
      { id: "b", unitLabel: "Slot 106", unitId: "u1", parking: true },
      { id: "c", unitLabel: "House improvement", unitId: "u1", houseImprovement: true },
      { id: "d", unitLabel: "Unit 5D", unitId: "u2" },
    ],
    (label) => label,
  );
  expect(items.map((item) => [item.label, item.kind, item.houseImprovement])).toEqual([
    ["Unit 5C", "Unit", true],
    ["Slot 106", "Parking", false],
    ["Unit 5D", "Unit", false],
  ]);
});

it("splits an address over two lines", () => {
  expect(addressLines("Purok 1, Liboron, Catigbian, Bohol, 6343, Philippines")).toEqual([
    "Purok 1, Liboron",
    "Catigbian, Bohol, 6343, Philippines",
  ]);
  expect(addressLines("Bohol")).toEqual(["Bohol"]);
  expect(addressLines(null)).toEqual([]);
});
