import { expect, it } from "vitest";
import { billLineKind, parseBillLineKind } from "./bill-line-kinds";

it("tells units, House improvement and parking apart", () => {
  expect(billLineKind({ houseImprovement: false, parking: false })).toBe("unit");
  expect(billLineKind({ houseImprovement: true, parking: false })).toBe("house_improvement");
  expect(billLineKind({ houseImprovement: false, parking: true })).toBe("parking");
  expect(parseBillLineKind("parking")).toBe("parking");
  expect(parseBillLineKind("nope")).toBeUndefined();
});
