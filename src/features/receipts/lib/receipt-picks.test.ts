import { expect, it } from "vitest";
import { mergeReceiptPicks } from "./receipt-picks";

it("keeps an earlier AR's units and parking when another AR adds more", () => {
  expect(
    mergeReceiptPicks(
      { propertyId: "tower-1", unitIds: ["a"], parkingSlotIds: ["p1"] },
      { propertyId: "tower-1", unitIds: ["b", "a"], parkingSlotIds: [] },
    ),
  ).toEqual({ propertyId: "tower-1", unitIds: ["a", "b"], parkingSlotIds: ["p1"] });
});

it("takes the first AR's picks whole on a lead that holds nothing", () => {
  expect(
    mergeReceiptPicks(
      { propertyId: null, unitIds: [], parkingSlotIds: [] },
      { propertyId: "tower-2", unitIds: ["c"], parkingSlotIds: ["p2"] },
    ),
  ).toEqual({ propertyId: "tower-2", unitIds: ["c"], parkingSlotIds: ["p2"] });
});

it("refuses units in another tower than the ones the lead already holds", () => {
  expect(
    mergeReceiptPicks(
      { propertyId: "tower-1", unitIds: ["a"], parkingSlotIds: [] },
      { propertyId: "tower-2", unitIds: ["c"], parkingSlotIds: [] },
    ),
  ).toMatchObject({ refused: expect.stringContaining("another tower") });
});
