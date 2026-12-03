"use server";

import { City, Country, State } from "country-state-city";
import { z } from "zod";

import { getAuthorizationContext } from "@/lib/permissions/authorization";

/** Our country names the place lists spell differently, by ISO code. */
const isoCodes: Record<string, string> = {
  "Antigua and Barbuda": "AG",
  Bahamas: "BS",
  "Cabo Verde": "CV",
  "Côte d'Ivoire": "CI",
  Czechia: "CZ",
  Eswatini: "SZ",
  Fiji: "FJ",
  Gambia: "GM",
  "Hong Kong": "HK",
  Macau: "MO",
  "North Macedonia": "MK",
  Palestine: "PS",
  "Papua New Guinea": "PG",
  "Saint Kitts and Nevis": "KN",
  "Saint Vincent and the Grenadines": "VC",
  "São Tomé and Príncipe": "ST",
  "Timor-Leste": "TL",
  "Trinidad and Tobago": "TT",
  "Vatican City": "VA",
};

const place = z.string().trim().min(1).max(120);
const isoCode = (country: string) =>
  isoCodes[country] ?? Country.getAllCountries().find((row) => row.name === country)?.isoCode;
const names = (rows: { name: string }[]) =>
  [...new Set(rows.map((row) => row.name))].sort((a, b) => a.localeCompare(b));

/** A country's provinces or states, by name; empty when there is no list for it. */
export async function provincesOf(country: string): Promise<string[]> {
  if (!(await getAuthorizationContext())) return [];
  const parsed = place.safeParse(country);
  const code = parsed.success && isoCode(parsed.data);
  return code ? names(State.getStatesOfCountry(code)) : [];
}

/** A province's or state's cities, by name; empty when there is no list for it. */
export async function citiesOf(country: string, province: string): Promise<string[]> {
  if (!(await getAuthorizationContext())) return [];
  const parsed = z.tuple([place, place]).safeParse([country, province]);
  const code = parsed.success && isoCode(parsed.data[0]);
  const state = code && State.getStatesOfCountry(code).find((row) => row.name === parsed.data[1]);
  return code && state ? names(City.getCitiesOfState(code, state.isoCode)) : [];
}
