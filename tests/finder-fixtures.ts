import type { Station } from "@/lib/data/types";
import type { FinderSite } from "@/lib/finder/types";

export function site(overrides: Partial<FinderSite> & { id: number }): FinderSite {
  return {
    name: `Site ${overrides.id}`,
    city: "Fresno",
    state: "CA",
    lat: 36.7,
    lng: -119.8,
    network: "WATT_EV",
    status: "E",
    vehicleClass: "MD",
    maxKw: 150,
    ports: 4,
    connectors: ["CCS"],
    truck:
      overrides.vehicleClass === undefined ||
      overrides.vehicleClass === "HD" ||
      overrides.vehicleClass === "MD",
    ...overrides,
  };
}

export function station(overrides: Partial<Station> & { id: number }): Station {
  return {
    name: `Station ${overrides.id}`,
    street: null,
    city: "Reno",
    state: "NV",
    zip: null,
    lat: 39.5,
    lng: -119.8,
    network: null,
    status: "E",
    access: "public",
    vehicleClass: null,
    maxKw: 0,
    ports: 1,
    connectors: [],
    portGroups: [],
    facility: null,
    owner: null,
    hours: null,
    pricing: null,
    phone: null,
    opened: null,
    expected: null,
    confirmed: null,
    updated: null,
    funding: [],
    restricted: null,
    ...overrides,
  };
}
