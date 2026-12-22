import { expect, it } from "vitest";
import { billLineKind, parseBillLineKind } from "./bill-line-kinds";

const line = {
  houseImprovement: false,
  unitLabel: "Unit 5C",
  unitId: "u",
  parkingSlotId: null,
  floor: "5th",
};

it("tells units, House improvement and parking apart", () => {
  expect(billLineKind(line)).toBe("unit");
  expect(billLineKind({ ...line, houseImprovement: true })).toBe("house_improvement");
  expect(billLineKind({ ...line, unitId: null, parkingSlotId: "s" })).toBe("parking");
  // A unit on a floor named Parking is parking.
  expect(billLineKind({ ...line, floor: "Parking" })).toBe("parking");
  expect(parseBillLineKind("parking")).toBe("parking");
  expect(parseBillLineKind("nope")).toBeUndefined();
});
