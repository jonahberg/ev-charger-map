import { describe, expect, it } from "vitest";
import {
  earliestPhaseNear,
  gapsAlong,
  hubsReached,
  indexCorridors,
  longestGap,
  placeSites,
} from "@/lib/corridors/analysis";
import type { RouteShape } from "@/lib/corridors/place";
import type { HubArea } from "@/lib/corridors/types";

// 106 miles along 40° N.
const shape: RouteShape = {
  line: [
    [-100, 40, 0],
    [-99, 40, 53],
    [-98, 40, 106],
  ],
  stretches: [],
};

describe("placeSites", () => {
  it("keeps sites within 5 miles, in route order, with mile and distance off the route", () => {
    const sites = [
      { id: "east", lng: -98.2, lat: 40.01 },
      { id: "far", lng: -99.5, lat: 40.3 },
      { id: "west", lng: -99.8, lat: 39.98 },
    ];
    const placed = placeSites(shape, sites);
    expect(placed.map((entry) => entry.site.id)).toEqual(["west", "east"]);
    expect(placed[0].mile).toBeCloseTo(10.6, 0);
    expect(placed[0].offMiles).toBeCloseTo(1.38, 1);
    expect(placed[1].mile).toBeCloseTo(95.4, 0);
  });

  it("takes a different threshold when asked", () => {
    const placed = placeSites(shape, [{ id: "far", lng: -99.5, lat: 40.3 }], 25);
    expect(placed).toHaveLength(1);
  });
});

describe("gapsAlong", () => {
  it("measures from each end of the route and between stops", () => {
    const gaps = gapsAlong(100, [
      { mile: 70, site: "b" },
      { mile: 20, site: "a" },
    ]);
    expect(gaps).toEqual([
      { from: 0, to: 20, miles: 20, start: null, end: "a" },
      { from: 20, to: 70, miles: 50, start: "a", end: "b" },
      { from: 70, to: 100, miles: 30, start: "b", end: null },
    ]);
    expect(longestGap(gaps)?.miles).toBe(50);
  });

  it("makes the whole route one gap when nothing qualifies", () => {
    expect(gapsAlong(250, [])).toEqual([{ from: 0, to: 250, miles: 250, start: null, end: null }]);
  });

  it("makes no gap between stops at the same mile, or at the very ends", () => {
    const gaps = gapsAlong(100, [
      { mile: 0, site: "start" },
      { mile: 40, site: "x" },
      { mile: 40, site: "y" },
      { mile: 100, site: "end" },
    ]);
    expect(gaps.map((gap) => [gap.from, gap.to])).toEqual([
      [0, 40],
      [40, 100],
    ]);
    expect(gaps[1].start).toBe("y");
  });

  it("gives ties to the first gap along the route", () => {
    const gaps = gapsAlong(90, [
      { mile: 30, site: "a" },
      { mile: 60, site: "b" },
    ]);
    expect(longestGap(gaps)?.from).toBe(0);
    expect(longestGap([])).toBeNull();
  });
});

describe("earliestPhaseNear", () => {
  const index = indexCorridors([
    { phase: 3, coords: [[-100, 40], [-98, 40]] },
    { phase: 1, coords: [[-100, 41], [-98, 41]] },
  ]);

  it("returns the earliest phase within 5 miles", () => {
    expect(earliestPhaseNear(index, [-99, 40.02])).toBe(3);
    expect(earliestPhaseNear(index, [-99, 40.99])).toBe(1);
  });

  it("returns null away from every corridor", () => {
    expect(earliestPhaseNear(index, [-99, 40.5])).toBeNull();
  });

  it("prefers the earlier phase when two pass close", () => {
    const both = indexCorridors([
      { phase: 2, coords: [[-100, 40], [-98, 40]] },
      { phase: 1, coords: [[-100, 40.05], [-98, 40.05]] },
    ]);
    expect(earliestPhaseNear(both, [-99, 40.02])).toBe(1);
  });
});

describe("hubsReached", () => {
  const areas: HubArea[] = [
    {
      name: "Square with a hole",
      rings: [
        [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]],
        [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
      ],
    },
    { name: "Elsewhere", rings: [[[20, 20], [20, 21], [21, 21], [21, 20], [20, 20]]] },
  ];

  it("counts a hub when a point lies inside it, and not when it lies in a hole", () => {
    expect(hubsReached(areas, [[2, 2]])).toEqual([true, false]);
    expect(hubsReached(areas, [[5, 5]])).toEqual([false, false]);
    expect(hubsReached(areas, [[5, 5], [20.5, 20.5]])).toEqual([false, true]);
  });
});
