import { expect, it } from "vitest";
import { describeTargets, grantSummary, initials } from "./access-summary";

const none = {
  isWholeProperty: false,
  floorCount: 0,
  unitCount: 0,
  parkingCount: 0,
  heldBackCount: 0,
};

it("describes a grant in words", () => {
  expect(grantSummary({ ...none, isWholeProperty: true, unitCount: 4 })).toBe("Whole property");
  expect(grantSummary({ ...none, unitCount: 3 })).toBe("3 units");
  expect(grantSummary({ ...none, floorCount: 1, unitCount: 1, heldBackCount: 2 })).toBe(
    "1 floor and 1 unit, 2 held back",
  );
  expect(grantSummary(none)).toBe("nothing");
});

it("names up to three floors, then counts the rest", () => {
  const floors = ["1st", "2nd", "3rd", "4th", "5th"].map((label) => ({ label }));
  expect(describeTargets({ floorCount: 2, unitCount: 0 }, floors.slice(0, 2))).toBe("1st and 2nd");
  expect(describeTargets({ floorCount: 5, unitCount: 0 }, floors, 2)).toBe(
    "1st, 2nd, 3rd and 2 more and 2 parking",
  );
});

it("takes the avatar letters from the first and last name", () => {
  expect(initials({ firstName: "ana", lastName: "Santos" })).toBe("AS");
});
