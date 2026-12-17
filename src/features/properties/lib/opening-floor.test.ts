import { expect, it } from "vitest";
import { openingFloor } from "./opening-floor";

it("opens on a lone floor, else on the picked units' floor when the property has it", () => {
  const floors = [{ id: "f1" }, { id: "f2" }];
  expect(openingFloor([{ id: "only" }], "f2")).toBe("only");
  expect(openingFloor(floors, "f2")).toBe("f2");
  expect(openingFloor(floors, "elsewhere")).toBeNull();
  expect(openingFloor(floors, null)).toBeNull();
});
