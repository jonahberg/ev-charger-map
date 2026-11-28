import { describe, expect, it } from "vitest";
import {
  degreesAround,
  haversineMiles,
  insideRings,
  lineMiles,
  nearestOnSegment,
  ringArea,
  simplifyIndices,
  type LngLat,
} from "@/lib/corridors/geo";
import { locateOnRoute, ON_ROUTE_MILES, type RouteShape } from "@/lib/corridors/place";

describe("haversineMiles", () => {
  it("measures a degree of latitude as about 69 miles", () => {
    expect(haversineMiles([-100, 40], [-100, 41])).toBeCloseTo(69.09, 1);
  });

  it("measures Los Angeles to New York as about 2,450 miles", () => {
    const miles = haversineMiles([-118.2437, 34.0522], [-74.006, 40.7128]);
    expect(miles).toBeGreaterThan(2430);
    expect(miles).toBeLessThan(2460);
  });

  it("sums a polyline", () => {
    expect(lineMiles([[-100, 40], [-100, 40.5], [-100, 41]])).toBeCloseTo(69.09, 1);
  });
});

describe("nearestOnSegment", () => {
  it("finds the foot of the perpendicular", () => {
    // A point a quarter of a degree north of an east-west segment's midpoint.
    const hit = nearestOnSegment([-99.5, 40.25], [-100, 40], [-99, 40]);
    expect(hit.t).toBeCloseTo(0.5, 2);
    expect(hit.miles).toBeCloseTo(17.27, 0);
  });

  it("clamps to the nearest end", () => {
    const hit = nearestOnSegment([-98, 40], [-100, 40], [-99, 40]);
    expect(hit.t).toBe(1);
    expect(hit.miles).toBeCloseTo(haversineMiles([-98, 40], [-99, 40]), 0);
  });
});

describe("degreesAround", () => {
  it("widens longitude with latitude", () => {
    const pad = degreesAround(45, 5);
    expect(pad.lat).toBeCloseTo(5 / 69.09, 3);
    expect(pad.lng).toBeGreaterThan(pad.lat * 1.4);
  });
});

describe("simplifyIndices", () => {
  it("drops vertices that sit on a straight line, keeps corners and forced vertices", () => {
    const coords: LngLat[] = [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [3, 1],
      [3, 2],
    ];
    expect(simplifyIndices(coords, 0.01)).toEqual([0, 3, 5]);
    expect(simplifyIndices(coords, 0.01, [1])).toEqual([0, 1, 3, 5]);
  });
});

describe("rings", () => {
  const outer: LngLat[] = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
    [0, 0],
  ];
  const hole: LngLat[] = [
    [4, 4],
    [6, 4],
    [6, 6],
    [4, 6],
    [4, 4],
  ];

  it("gives clockwise rings a negative area, as shapefile outer rings are", () => {
    expect(ringArea(outer)).toBeLessThan(0);
    expect(ringArea(hole)).toBeGreaterThan(0);
  });

  it("treats a hole as outside", () => {
    expect(insideRings([2, 2], [outer, hole])).toBe(true);
    expect(insideRings([5, 5], [outer, hole])).toBe(false);
    expect(insideRings([12, 5], [outer, hole])).toBe(false);
  });
});

describe("locateOnRoute", () => {
  // A 138-mile east-west line along 40° N, with a straight join (no mapped road) in its middle third.
  const shape: RouteShape = {
    line: [
      [-100, 40, 0],
      [-99, 40, 53.0],
      [-98.5, 40, 79.5],
      [-97.5, 40, 132.5],
    ],
    stretches: [{ kind: "straight", via: null, from: 53.0, to: 79.5 }],
  };

  it("uses a 5-mile threshold by default", () => {
    expect(ON_ROUTE_MILES).toBe(5);
  });

  it("returns the mile position and the distance off the route", () => {
    const hit = locateOnRoute(shape, [-99.5, 40.03]);
    expect(hit).not.toBeNull();
    expect(hit!.mile).toBeCloseTo(26.5, 0);
    expect(hit!.offMiles).toBeCloseTo(2.07, 1);
  });

  it("interpolates the mile between vertices from the stored miles, not the drawn length", () => {
    const hit = locateOnRoute(shape, [-98, 40]);
    expect(hit!.mile).toBeCloseTo(106, 0);
  });

  it("ignores points farther than the threshold", () => {
    expect(locateOnRoute(shape, [-99.5, 40.2])).toBeNull();
  });

  it("does not place anything on a straight join", () => {
    // Beside the middle of the straight join, but within 5 miles of its line.
    const hit = locateOnRoute(shape, [-98.75, 40.01]);
    // Only the ends of the mapped road on either side can claim it, and they are over 5 miles away.
    expect(hit).toBeNull();
  });
});
