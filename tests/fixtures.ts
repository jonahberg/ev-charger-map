import type { Dataset, Station } from "@/lib/data/types";

export function station(overrides: Partial<Station> = {}): Station {
  return {
    id: 1,
    name: "Site",
    street: null,
    city: "Town",
    state: "CA",
    zip: null,
    lat: 34,
    lng: -118,
    network: null,
    status: "E",
    access: "public",
    vehicleClass: null,
    maxKw: 150,
    ports: 4,
    connectors: ["CCS"],
    portGroups: [{ connector: "CCS", kw: 150, count: 4 }],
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

export function dataset(date: string, stations: Station[], fetchedAt = `${date}T18:00:00.000Z`): Dataset {
  return { date, fetchedAt, source: "test", stations };
}

/** `count` plain sites with ids starting at `from`. */
export function sites(count: number, from = 1): Station[] {
  return Array.from({ length: count }, (_, index) => station({ id: from + index }));
}
