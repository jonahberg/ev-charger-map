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

  it("returns the nearest three by straight line, skipping itself and hubs with no point", () => {
    const found = nearbyHubs(origin, list);
    expect(found.map((entry) => entry.hub.slug)).toEqual(["near", "middle", "far"]);
    expect(found[0].miles).toBeCloseTo(6.9, 1);
    expect(found.map((entry) => entry.approximate)).toEqual([false, true, false]);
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
    expect(distanceText({ miles: 0, approximate: true })).toBe("Same town");
  });
});
