import { describe, expect, it } from "vitest";
import { distanceMiles, formatMiles, nearest } from "@/lib/geo/distance";

describe("distanceMiles", () => {
  it("is zero for the same point", () => {
    expect(distanceMiles({ lat: 35, lng: -119 }, { lat: 35, lng: -119 })).toBe(0);
  });

  it("matches the known great-circle distance from Los Angeles to New York", () => {
    // LAX to JFK is about 2,475 statute miles.
    const miles = distanceMiles({ lat: 33.9425, lng: -118.4081 }, { lat: 40.6413, lng: -73.7781 });
    expect(miles).toBeGreaterThan(2460);
    expect(miles).toBeLessThan(2490);
  });

  it("puts one degree of latitude at about 69 miles", () => {
    expect(distanceMiles({ lat: 40, lng: -100 }, { lat: 41, lng: -100 })).toBeCloseTo(69.1, 0);
  });

  it("is symmetric and works across the antimeridian", () => {
    const a = { lat: 52, lng: 179.5 };
    const b = { lat: 52, lng: -179.5 };
    expect(distanceMiles(a, b)).toBeCloseTo(distanceMiles(b, a), 9);
    expect(distanceMiles(a, b)).toBeLessThan(50);
  });
});

describe("nearest", () => {
  const origin = { id: 1, lat: 35, lng: -119 };
  const candidates = [
    { id: 1, lat: 35, lng: -119 },
    { id: 4, lat: 35.5, lng: -119 },
    { id: 2, lat: 35.1, lng: -119 },
    { id: 3, lat: 35.1, lng: -119 },
    { id: 5, lat: 40, lng: -119 },
  ];

  it("skips the origin, sorts nearest first and breaks ties by id", () => {
    expect(nearest(origin, candidates, 8).map((site) => site.id)).toEqual([2, 3, 4, 5]);
  });

  it("returns at most the limit, with distances attached", () => {
    const result = nearest(origin, candidates, 2);
    expect(result).toHaveLength(2);
    expect(result[0].miles).toBeCloseTo(6.9, 1);
  });

  it("handles an empty list and a zero limit", () => {
    expect(nearest(origin, [], 8)).toEqual([]);
    expect(nearest(origin, candidates, 0)).toEqual([]);
  });
});

describe("formatMiles", () => {
  it("keeps a decimal under ten miles and rounds above", () => {
    expect(formatMiles(0.42)).toBe("0.4 mi");
    expect(formatMiles(9.96)).toBe("10 mi");
    expect(formatMiles(12.4)).toBe("12 mi");
    expect(formatMiles(1204.6)).toBe("1,205 mi");
  });
});
