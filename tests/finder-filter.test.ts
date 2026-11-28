import { describe, expect, it } from "vitest";
import { searchSites, siteSearchIndex } from "@/lib/finder/search";
import {
  applyFilters,
  bestLoosening,
  describeFilters,
  facetCounts,
  loosen,
  matches,
} from "@/lib/finder/filter";
import { inBounds, sortSites } from "@/lib/finder/sort";
import { DEFAULT_FILTERS } from "@/lib/finder/state";
import { site } from "./finder-fixtures";

const none = new Set<number>();

const sites = [
  site({ id: 1, vehicleClass: "HD", maxKw: 1200, ports: 3, connectors: ["MCS", "CCS"] }),
  site({ id: 2, vehicleClass: "MD", maxKw: 350, ports: 8, status: "P", state: "NV", network: "TESLA" }),
  site({ id: 3, vehicleClass: "MD", maxKw: 0, ports: 2, status: "T" }),
  site({ id: 4, vehicleClass: "LD", maxKw: 150, ports: 12, truck: false }),
  site({ id: 5, vehicleClass: null, maxKw: 62, ports: 1, truck: false, connectors: ["CHAdeMO"] }),
];

describe("matches", () => {
  it("shows medium- and heavy-duty sites by default, of any status", () => {
    expect(applyFilters(sites, DEFAULT_FILTERS, none).map((s) => s.id)).toEqual([1, 2, 3]);
  });

  it("narrows to heavy-duty, or widens to every site", () => {
    expect(applyFilters(sites, { ...DEFAULT_FILTERS, reach: "hd" }, none).map((s) => s.id)).toEqual([1]);
    expect(applyFilters(sites, { ...DEFAULT_FILTERS, reach: "every" }, none)).toHaveLength(5);
  });

  it("treats power that is not reported as below any minimum", () => {
    const filters = { ...DEFAULT_FILTERS, reach: "every" as const, minKw: 150 as const };
    expect(applyFilters(sites, filters, none).map((s) => s.id)).toEqual([1, 2, 4]);
  });

  it("matches any of the chosen connectors", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      reach: "every" as const,
      connectors: ["MCS" as const, "CHAdeMO" as const],
    };
    expect(applyFilters(sites, filters, none).map((s) => s.id)).toEqual([1, 5]);
  });

  it("keeps temporarily unavailable sites out of open and planned, and in all", () => {
    const ids = (status: "open" | "planned" | "all") =>
      applyFilters(sites, { ...DEFAULT_FILTERS, status }, none).map((s) => s.id);
    expect(ids("open")).toEqual([1]);
    expect(ids("planned")).toEqual([2]);
    expect(ids("all")).toEqual([1, 2, 3]);
  });

  it("filters by network, state and saved sites", () => {
    expect(matches(sites[1], { ...DEFAULT_FILTERS, network: "TESLA", state: "NV" }, none)).toBe(true);
    expect(matches(sites[0], { ...DEFAULT_FILTERS, network: "TESLA" }, none)).toBe(false);
    expect(applyFilters(sites, { ...DEFAULT_FILTERS, saved: true }, new Set([3])).map((s) => s.id)).toEqual([
      3,
    ]);
  });
});

describe("bestLoosening", () => {
  it("names the one filter whose removal shows the most sites", () => {
    const filters = { ...DEFAULT_FILTERS, connectors: ["NACS" as const], status: "open" as const };
    const result = bestLoosening(sites, filters, none, false);
    expect(result).toEqual({ key: "connectors", label: "Allow any connector", count: 1 });
  });

  it("widens reach one step, and only to sites that are loaded", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      reach: "hd" as const,
      minKw: 350 as const,
      status: "planned" as const,
    };
    expect(bestLoosening(sites, filters, none, false)?.key).toBe("reach");
    expect(loosen(filters, "reach").reach).toBe("trucks");
    const trucks = { ...DEFAULT_FILTERS, connectors: ["CHAdeMO" as const] };
    expect(bestLoosening(sites, trucks, none, false)?.key).toBe("connectors");
    expect(bestLoosening(sites, { ...trucks, status: "open" as const }, none, false)?.key).toBe("connectors");
  });

  it("returns nothing when no single change helps", () => {
    expect(bestLoosening(sites, DEFAULT_FILTERS, none, true)).toBeNull();
  });
});

describe("describeFilters and facets", () => {
  it("describes the filters in plain words", () => {
    expect(
      describeFilters({
        ...DEFAULT_FILTERS,
        minKw: 1000,
        connectors: ["MCS", "CCS", "NACS"],
        status: "open",
        network: "WATT_EV",
        state: "CA",
      }),
    ).toEqual(["1 MW or more", "MCS, CCS or NACS", "open", "on WattEV", "in California"]);
  });

  it("counts networks among sites that pass every other filter", () => {
    const counts = facetCounts(sites, { ...DEFAULT_FILTERS, network: "TESLA" }, none, "network");
    expect(Object.fromEntries(counts)).toEqual({ WATT_EV: 2, TESLA: 1 });
  });
});

describe("sortSites", () => {
  const center = { lng: -119.8, lat: 36.7 };

  it("puts heavy-duty first, then medium-duty, then the rest", () => {
    expect(sortSites(sites, "ports", center).map((s) => s.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it("sorts by power within a class", () => {
    const mixed = [
      site({ id: 7, maxKw: 50 }),
      site({ id: 8, maxKw: 400 }),
      site({ id: 9, vehicleClass: "HD", maxKw: 10 }),
    ];
    expect(sortSites(mixed, "power", center).map((s) => s.id)).toEqual([9, 8, 7]);
  });

  it("sorts by distance from the map center", () => {
    const near = site({ id: 10, lng: -119.7, lat: 36.7 });
    const far = site({ id: 11, lng: -118, lat: 34 });
    expect(sortSites([far, near], "nearest", center).map((s) => s.id)).toEqual([10, 11]);
  });

  it("checks bounds", () => {
    expect(inBounds({ lng: -119, lat: 36 }, [-120, 35, -118, 37])).toBe(true);
    expect(inBounds({ lng: -117, lat: 36 }, [-120, 35, -118, 37])).toBe(false);
  });
});

describe("searchSites", () => {
  const index = siteSearchIndex([
    site({ id: 21, name: "Bakersfield Plaza", vehicleClass: "LD", truck: false, city: "Bakersfield" }),
    site({ id: 22, name: "WattEV - Bakersfield (HWY65)", vehicleClass: "HD", city: "Bakersfield" }),
    site({ id: 23, name: "Bakery Row", vehicleClass: "MD", city: "Fresno" }),
    site({ id: 24, name: null, vehicleClass: null, truck: false }),
  ]);

  it("puts truck sites first, then name prefixes before word matches", () => {
    expect(searchSites(index, "bake", 5).map((s) => s.id)).toEqual([23, 22, 21]);
  });

  it("matches the city too, and needs two characters", () => {
    expect(searchSites(index, "fresno", 5).map((s) => s.id)).toEqual([23]);
    expect(searchSites(index, "b", 5)).toEqual([]);
  });
});
