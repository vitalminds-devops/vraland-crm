import { expect, it } from "vitest";
import { spouseFields } from "./spouse";

it("keeps a married contact's spouse, its full name in order", () => {
  expect(
    spouseFields({
      civilStatus: "Married",
      spouseLastName: "CRUZ",
      spouseFirstName: "JEFFREY",
      spouseMiddleName: "",
    }),
  ).toEqual({
    spouseFirstName: "JEFFREY",
    spouseMiddleName: null,
    spouseLastName: "CRUZ",
    spouseName: "JEFFREY CRUZ",
  });
});

it("clears the spouse for any other civil status", () => {
  expect(spouseFields({ civilStatus: "Single", spouseFirstName: "JEFFREY" })).toEqual({
    spouseFirstName: null,
    spouseMiddleName: null,
    spouseLastName: null,
    spouseName: null,
  });
});
