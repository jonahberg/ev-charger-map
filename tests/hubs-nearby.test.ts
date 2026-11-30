import { describe, expect, it } from "vitest";
import { distanceText, nearbyHubs } from "@/lib/hubs/nearby";
import { hub } from "./hub-fixtures";

describe("nearbyHubs", () => {
  const origin = hub({ slug: "origin", lat: 34, lng: -118 });
  const list = [
    origin,
    hub({ slug: "far", lat: 36, lng: -118 }),
    hub({ slug: "near", lat: 34.1, lng: -118 }),
    hub({ slug: "middle", lat: 35, lng: -118, coordsFrom: "city" }),
    hub({ slug: "nowhere", lat: null, lng: null, coordsFrom: null }),
    hub({ slug: "farther", lat: 40, lng: -118 }),
  ];

  it("returns the nearest open hubs by straight line, skipping itself and hubs with no point", () => {
    const found = nearbyHubs(origin, list);
    expect(found.map((entry) => entry.hub.slug)).toEqual(["near", "middle", "far"]);
    expect(found[0].miles).toBeCloseTo(6.9, 1);
    expect(found.map((entry) => entry.approximate)).toEqual([false, true, false]);
  });

  it("lists open hubs first, then the nearest not open yet, each nearest first", () => {
    const mixed = [
      origin,
      hub({ slug: "announced-near", lat: 34.05, lng: -118, status: "announced" }),
      hub({ slug: "building-near", lat: 34.08, lng: -118, status: "building" }),
      hub({ slug: "open-far", lat: 36, lng: -118 }),
      hub({ slug: "open-near", lat: 34.2, lng: -118 }),
      hub({ slug: "announced-far", lat: 38, lng: -118, status: "announced" }),
    ];
    expect(nearbyHubs(origin, mixed).map((entry) => entry.hub.slug)).toEqual([
      "open-near",
      "open-far",
      "announced-near",
      "building-near",
    ]);
    expect(nearbyHubs(origin, mixed, { open: 1, other: 1 }).map((entry) => entry.hub.slug)).toEqual([
      "open-near",
      "announced-near",
    ]);
  });

  it("says two hubs are in the same town only when city and state match", () => {
    const here = hub({ slug: "here", city: "Rancho Dominguez", coordsFrom: "city" });
    const found = nearbyHubs(here, [
      hub({ slug: "gardena", city: "Gardena", lat: 34.001, lng: -118 }),
      hub({ slug: "same", city: "Rancho Dominguez", lat: 34.002, lng: -118 }),
    ]);
    const text = Object.fromEntries(found.map((entry) => [entry.hub.slug, distanceText(entry)]));
    expect(text).toEqual({ gardena: "About 0.1 mi", same: "Same town" });
  });

  it("has no neighbors for a hub with no point", () => {
    expect(nearbyHubs(list[4], list)).toEqual([]);
  });
});

describe("distanceText", () => {
  it("marks distances from a city center as approximate", () => {
    expect(distanceText({ miles: 12.3, approximate: false })).toBe("12 mi");
    expect(distanceText({ miles: 4.25, approximate: false })).toBe("4.3 mi");
    expect(distanceText({ miles: 12.3, approximate: true })).toBe("About 12 mi");
    expect(distanceText({ miles: 0, approximate: true, sameTown: true })).toBe("Same town");
    expect(distanceText({ miles: 0.4, approximate: true, sameTown: false })).toBe("About 0.4 mi");
    expect(distanceText({ miles: 0.4, approximate: true })).toBe("About 0.4 mi");
  });
});
