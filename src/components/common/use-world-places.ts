"use client";

import { useEffect, useState } from "react";

import { isPhilippines } from "@/lib/countries";
import { citiesOf, provincesOf } from "@/lib/places/world-places.actions";

// One request per list for the whole visit; a failed one is asked again next time.
const lists = new Map<string, Promise<string[]>>();
function load(key: string, fetch: () => Promise<string[]>) {
  let list = lists.get(key);
  if (!list) {
    list = fetch().catch(() => {
      lists.delete(key);
      return [];
    });
    lists.set(key, list);
  }
  return list;
}

/**
 * The province and city lists for an address outside the Philippines (which has its own).
 * Each is null while loading and empty when there is no list, so the field is typed instead.
 */
export function useWorldPlaces(
  country: string | null | undefined,
  province: string | null | undefined,
) {
  const abroad = country && !isPhilippines(country) ? country : null;
  const cityKey = abroad && province ? `${abroad}\n${province}` : null;
  const [provinces, setProvinces] = useState<{ key: string; list: string[] } | null>(null);
  const [cities, setCities] = useState<{ key: string; list: string[] } | null>(null);

  useEffect(() => {
    if (!abroad) return;
    let live = true;
    void load(abroad, () => provincesOf(abroad)).then((list) => {
      if (live) setProvinces({ key: abroad, list });
    });
    return () => {
      live = false;
    };
  }, [abroad]);

  useEffect(() => {
    if (!abroad || !province || !cityKey) return;
    let live = true;
    void load(cityKey, () => citiesOf(abroad, province)).then((list) => {
      if (live) setCities({ key: cityKey, list });
    });
    return () => {
      live = false;
    };
  }, [abroad, province, cityKey]);

  return {
    provinces: provinces?.key === abroad ? provinces.list : null,
    cities: !cityKey ? [] : cities?.key === cityKey ? cities.list : null,
  };
}
