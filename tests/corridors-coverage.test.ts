import { describe, expect, it } from "vitest";
import { indexCorridors } from "@/lib/corridors/analysis";
import {
  analyseRoute,
  endLabel,
  phaseStats,
  sitesOnCorridors,
  type CorridorSite,
} from "@/lib/corridors/coverage";
import type { HubsFile, PhaseInfo, RouteData } from "@/lib/corridors/types";

function site(id: number, lng: number, lat: number, overrides: Partial<CorridorSite> = {}): CorridorSite {
  return {
    id,
    name: `Site ${id}`,
    city: `Town ${id}`,
    state: "KS",
    network: null,
    vehicleClass: "HD",
    status: "E",
    maxKw: 350,
    ports: 4,
    megawatt: false,
    lng,
    lat,
    ...overrides,
  };
}

// 106 miles along 40° N, Kansas then Missouri.
const route: RouteData = {
  id: "i-test",
  sign: "I70",
  name: "I-70",
  qualifier: null,
  direction: "west-east",
  from: { name: "Westville", state: "KS" },
  to: { name: "Eastville", state: "MO" },
  miles: 106,
  lengthFieldMiles: 106,
  ownMiles: 106,
  offChainMiles: 0,
  published: null,
  line: [
    [-100, 40, 0],
    [-99, 40, 53],
    [-98, 40, 106],
  ],
  states: [
    { state: "KS", from: 0, to: 53 },
    { state: "MO", from: 53, to: 106 },
  ],
  stretches: [],
  cities: [],
};

describe("analyseRoute", () => {
  const sites = [
    site(1, -99.8, 40.01), // heavy-duty, open, mile 10.6
    site(2, -99.2, 40.01, { vehicleClass: "MD" }), // medium-duty, open, mile 42.4
    site(3, -98.5, 40.01, { status: "P" }), // heavy-duty, planned
    site(4, -98.4, 40.01, { status: "T" }), // heavy-duty, temporarily unavailable
    site(5, -98.2, 40.3), // heavy-duty, open, 20 miles off the route
  ];
  const result = analyseRoute(route, sites);

  it("places every truck site within 5 miles, whatever its status", () => {
    expect(result.placed.map((entry) => entry.id)).toEqual([1, 2, 3, 4]);
  });

  it("measures heavy-duty gaps between open heavy-duty sites only", () => {
    expect(result.heavyGaps.map((gap) => Math.round(gap.miles))).toEqual([11, 95]);
    expect(result.longestHeavy?.start.label).toBe("Town 1, KS");
    expect(result.longestHeavy?.end.label).toBe("the east end near Eastville, MO");
    expect(result.longestHeavy?.end.site).toBeNull();
    expect(result.longestHeavy?.states).toEqual(["KS", "MO"]);
  });

  it("counts medium-duty sites in the medium-duty-or-larger gaps", () => {
    expect(result.truckGaps.map((gap) => Math.round(gap.miles))).toEqual([11, 32, 64]);
    expect(result.longestTruck?.start.site).toEqual({ id: 2, name: "Site 2" });
    expect(result.longestTruck?.states).toEqual(["KS", "MO"]);
  });

  it("makes the whole route one gap when no open heavy-duty site is on it", () => {
    const none = analyseRoute(route, [site(9, -99, 40.01, { status: "P" })]);
    expect(none.heavyGaps).toHaveLength(1);
    expect(none.longestHeavy?.miles).toBe(106);
    expect(none.longestHeavy?.start.label).toBe("the west end near Westville, KS");
  });
});

describe("endLabel", () => {
  it("names south and north ends for odd-numbered routes", () => {
    const odd = { ...route, direction: "south-north" as const };
    expect(endLabel(odd, "start")).toBe("the south end near Westville, KS");
    expect(endLabel(odd, "end")).toBe("the north end near Eastville, MO");
  });
});

describe("phaseStats", () => {
  const phases: PhaseInfo[] = [1, 2, 3, 4].map((phase) => ({
    phase: phase as 1 | 2 | 3 | 4,
    years: "",
    outcome: "",
    strategyMiles: 0,
    strategyShare: 0,
    miles: 0,
    newMiles: 0,
  }));
  // A Phase 2 corridor along 40° N, a Phase 4 corridor along 42° N.
  const index = indexCorridors([
    { phase: 2, coords: [[-100, 40], [-98, 40]] },
    { phase: 4, coords: [[-100, 42], [-98, 42]] },
  ]);
  const square = (x: number, y: number): [number, number][] => [
    [x, y],
    [x, y + 1],
    [x + 1, y + 1],
    [x + 1, y],
    [x, y],
  ];
  const hubs: HubsFile = {
    built: "",
    sets: [
      { phases: [1, 2], areas: [{ name: "South hub", rings: [square(-99.5, 39.5)] }, { name: "Far hub", rings: [square(-90, 30)] }] },
      { phases: [3], areas: [{ name: "Phase 3 hub", rings: [square(-99.5, 41.5)] }] },
      {
        phases: [4],
        areas: [{ name: "Everywhere", rings: [[[-120, 20], [-120, 50], [-80, 50], [-80, 20], [-120, 20]]] }],
      },
    ],
  };
  const sites = sitesOnCorridors(index, [
    site(1, -99, 40.02), // open heavy-duty near the Phase 2 corridor, inside the south hub
    site(2, -99, 40.03, { vehicleClass: "MD" }), // open medium-duty near Phase 2
    site(3, -99, 40.04, { status: "P" }), // planned heavy-duty near Phase 2
    site(4, -99, 40.05, { status: "T" }), // temporarily unavailable heavy-duty near Phase 2
    site(5, -99, 42.02), // open heavy-duty near the Phase 4 corridor, inside the Phase 3 hub
    site(6, -99, 41), // open heavy-duty near no corridor, in no hub before Phase 4
  ]);
  const stats = phaseStats(phases, hubs, sites);

  it("finds the earliest phase each site is near", () => {
    expect(sites.map((entry) => entry.phase)).toEqual([2, 2, 2, 2, 4, null]);
  });

  it("counts a site near a Phase 2 corridor in Phases 2 to 4, not Phase 1", () => {
    expect(stats.map((stat) => stat.heavyOpen)).toEqual([0, 1, 1, 2]);
    expect(stats.map((stat) => stat.truckOpen)).toEqual([0, 2, 2, 3]);
    expect(stats.map((stat) => stat.heavyPlanned)).toEqual([0, 1, 1, 1]);
  });

  it("uses the shared hub file for Phases 1 and 2, and says so", () => {
    expect(stats[0].hubAreas.map((area) => area.name)).toEqual(["South hub", "Far hub"]);
    expect(stats[1].hubAreas).toEqual(stats[0].hubAreas);
    expect(stats[0].sharedHubFile).toEqual([1, 2]);
    expect(stats[2].sharedHubFile).toEqual([]);
  });

  it("counts a hub only when an open heavy-duty site lies inside it", () => {
    // Sites 1 to 4 sit in the south hub; only site 1 is open and heavy-duty.
    expect(stats[0].hubAreas.map((area) => area.reached)).toEqual([true, false]);
    // Site 5 lies in the Phase 3 hub; a hub counts whether or not the site is near a corridor.
    expect(stats[2].hubAreas.map((area) => area.reached)).toEqual([true]);
    expect(stats[3].hubAreas.map((area) => area.reached)).toEqual([true]);
  });

  it("does not count a hub reached only by planned or unavailable sites", () => {
    const onlyPlanned = phaseStats(phases, hubs, sitesOnCorridors(index, [site(3, -99, 40.04, { status: "P" })]));
    expect(onlyPlanned[0].hubAreas.map((area) => area.reached)).toEqual([false, false]);
  });
});
