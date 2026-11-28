import { describe, expect, it } from "vitest";
import { countByClass, hasMegawatt, isTruckSite, summarize } from "@/lib/data/stats";
import type { Dataset, Station } from "@/lib/data/types";

function station(overrides: Partial<Station>): Station {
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

const dataset: Dataset = {
  fetchedAt: "2026-11-28T05:30:30Z",
  date: "2026-11-27",
  source: "test",
  stations: [
    station({ id: 1, vehicleClass: "HD", ports: 50, connectors: ["MCS", "CCS"], maxKw: 1200 }),
    station({ id: 2, vehicleClass: "HD", ports: 12, state: "NJ" }),
    station({ id: 3, vehicleClass: "HD", status: "P", ports: 36 }),
    station({ id: 4, vehicleClass: "MD" }),
    station({ id: 5, vehicleClass: "LD" }),
    station({ id: 6 }),
    station({ id: 7, status: "T" }),
    station({ id: 8, vehicleClass: "HD", access: "private" }),
    station({ id: 9, vehicleClass: "HD", ports: 8 }),
  ],
};

describe("countByClass", () => {
  it("counts each federal vehicle class and the records that report none", () => {
    expect(countByClass(dataset.stations)).toEqual({ HD: 5, MD: 1, LD: 1, none: 2, total: 9 });
  });
});

describe("summarize", () => {
  const summary = summarize(dataset);

  it("splits public sites by status", () => {
    expect(summary.open).toEqual({ HD: 3, MD: 1, LD: 1, none: 1, total: 6 });
    expect(summary.planned.HD).toBe(1);
    expect(summary.unavailable.total).toBe(1);
  });

  it("keeps private sites out of the public counts", () => {
    expect(summary.privateOpen).toEqual({ HD: 1, MD: 0, LD: 0, none: 0, total: 1 });
  });

  it("adds up ports at open heavy-duty sites only", () => {
    expect(summary.heavyDutyPorts).toBe(70);
  });

  it("ranks states by open heavy-duty sites", () => {
    expect(summary.heavyDutyByState).toEqual([
      { state: "CA", count: 2 },
      { state: "NJ", count: 1 },
    ]);
  });

  it("counts megawatt sites", () => {
    expect(summary.megawattOpen).toBe(1);
    expect(summary.megawattPlanned).toBe(0);
  });
});

describe("site tests", () => {
  it("calls a site megawatt by connector or by rated power", () => {
    expect(hasMegawatt(station({ connectors: ["MCS"] }))).toBe(true);
    expect(hasMegawatt(station({ maxKw: 1000 }))).toBe(true);
    expect(hasMegawatt(station({ maxKw: 999 }))).toBe(false);
  });

  it("calls a site a truck site only when the record marks it medium- or heavy-duty", () => {
    expect(isTruckSite(station({ vehicleClass: "MD" }))).toBe(true);
    expect(isTruckSite(station({ vehicleClass: "LD" }))).toBe(false);
    expect(isTruckSite(station({ vehicleClass: null, maxKw: 350 }))).toBe(false);
  });
});
