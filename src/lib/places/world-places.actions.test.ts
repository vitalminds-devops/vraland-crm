import { beforeEach, expect, it, vi } from "vitest";

const signedIn = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/permissions/authorization", () => ({
  getAuthorizationContext: async () => (signedIn.value ? { userId: "u" } : null),
}));

import { citiesOf, provincesOf } from "./world-places.actions";

beforeEach(() => {
  signedIn.value = true;
});

it("lists a country's provinces and a province's cities", async () => {
  expect(await provincesOf("Italy")).toContain("Apulia");
  const cities = await citiesOf("United States", "California");
  expect(cities).toContain("Los Angeles");
  expect(cities).toEqual([...cities].sort((a, b) => a.localeCompare(b)));
});

it("finds countries the lists spell differently", async () => {
  for (const name of [
    "Czechia",
    "Bahamas",
    "Fiji",
    "Côte d'Ivoire",
    "North Macedonia",
    "Timor-Leste",
  ])
    expect([name, (await provincesOf(name)).length > 0]).toEqual([name, true]);
  expect(await provincesOf("Atlantis")).toEqual([]);
});

it("gives nothing to someone signed out", async () => {
  signedIn.value = false;
  expect(await provincesOf("Italy")).toEqual([]);
  expect(await citiesOf("Italy", "Apulia")).toEqual([]);
});
