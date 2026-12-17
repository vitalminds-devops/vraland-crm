import { describe, expect, it } from "vitest";
import { allProvinces, barangaysForCity, citiesForProvince, getCityCodeByName } from "./location";

describe("barangaysForCity", () => {
  it("lists Manila's barangays, filed under its districts, under Manila City", () => {
    const names = barangaysForCity(getCityCodeByName("Manila City", "Metro Manila")).map(
      (barangay) => barangay.name,
    );
    expect(names.length).toBeGreaterThan(890);
    expect(names.indexOf("Barangay 2")).toBeLessThan(names.indexOf("Barangay 10"));
  });

  it("gives every city in every province at least one barangay", () => {
    const empty = allProvinces
      .flatMap((province) => citiesForProvince(province.name))
      .filter((city) => barangaysForCity(city.code).length === 0);
    expect(empty).toEqual([]);
  });
});
