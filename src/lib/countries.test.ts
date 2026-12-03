import { expect, it } from "vitest";

import { COUNTRIES, foreignCountryAtEnd, isPhilippines } from "./countries";

it("lists the Philippines first and treats a blank country as the Philippines", () => {
  expect(COUNTRIES[0]).toBe("Philippines");
  expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length);
  expect(isPhilippines(null)).toBe(true);
  expect(isPhilippines("Philippines")).toBe(true);
  expect(isPhilippines("Japan")).toBe(false);
});

it("finds a foreign country at the end of an address", () => {
  expect(foreignCountryAtEnd("123 Main St., Seattle, WA 98101, U.S.A.")).toEqual({
    country: "United States",
    rest: "123 Main St., Seattle, WA 98101",
  });
  expect(foreignCountryAtEnd("1-2-3 SHIBUYA TOKYO JAPAN")).toEqual({
    country: "Japan",
    rest: "1-2-3 SHIBUYA TOKYO",
  });
  expect(foreignCountryAtEnd("JUBA SOUTH SUDAN")?.country).toBe("South Sudan");
  expect(foreignCountryAtEnd("BRGY LALUD CALAPAN CITY ORIENTAL MINDORO")).toBeNull();
  expect(foreignCountryAtEnd("PUROK 2 SAN JOSE PHILIPPINES")).toBeNull();
});
