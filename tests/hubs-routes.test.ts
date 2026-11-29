import { describe, expect, it } from "vitest";
import type { RouteShape } from "@/lib/corridors/place";
import {
  chargerLine,
  checkStretch,
  defaultQuery,
  parseQuery,
  placeHubs,
  placeId,
  queryString,
  routePlaces,
  usableBy,
  usableCounts,
  type PlacedHub,
} from "@/lib/hubs/routes";
import type { Hub } from "@/lib/hubs/types";
import { hub } from "./hub-fixtures";

// 106 miles along 40° N.
const shape: RouteShape = {
  line: [
    [-100, 40, 0],
    [-99, 40, 53],
    [-98, 40, 106],
  ],
  stretches: [],
};

/** A hub already placed at a mile, for the stretch checks. */
function at(mile: number, overrides: Partial<Hub> = {}): PlacedHub<Hub> {
  return {
    hub: hub({ slug: `hub-${mile}`, ...overrides }),
    mile,
    offMiles: 0.5,
    approximate: overrides.coordsFrom === "city",
  };
}

describe("usableBy", () => {
  it("counts only open hubs a driver may use", () => {
    expect(usableBy(hub({ access: "any-truck" }), "any")).toBe(true);
    expect(usableBy(hub({ access: "reservation" }), "any")).toBe(false);
    expect(usableBy(hub({ access: "reservation" }), "fleet")).toBe(true);
    expect(usableBy(hub({ access: "account" }), "fleet")).toBe(true);
    expect(usableBy(hub({ access: "maker-network" }), "fleet")).toBe(false);
    expect(usableBy(hub({ access: "maker-network" }), "tesla")).toBe(true);
    expect(usableBy(hub({ access: "any-truck" }), "tesla")).toBe(true);
    expect(usableBy(hub({ access: "account" }), "tesla")).toBe(false);
  });

  it("never counts unknown access, or hubs being built or announced", () => {
    for (const driver of ["any", "fleet", "tesla"] as const) {
      expect(usableBy(hub({ access: "unknown" }), driver)).toBe(false);
      expect(usableBy(hub({ status: "building" }), driver)).toBe(false);
      expect(usableBy(hub({ status: "announced" }), driver)).toBe(false);
    }
  });
});

describe("placeHubs", () => {
  it("places hubs within 5 miles in route order, flags city centers and skips hubs without a point", () => {
    const placed = placeHubs(shape, [
      hub({ slug: "east", lng: -98.2, lat: 40.01, coordsFrom: "geocoder" }),
      hub({ slug: "far", lng: -99.5, lat: 40.3 }),
      hub({ slug: "west", lng: -99.8, lat: 39.98, coordsFrom: "city" }),
      hub({ slug: "nowhere", lng: null, lat: null, coordsFrom: null }),
    ]);
    expect(placed.map((entry) => entry.hub.slug)).toEqual(["west", "east"]);
    expect(placed[0].mile).toBeCloseTo(10.6, 0);
    expect(placed[0].offMiles).toBeCloseTo(1.38, 1);
    expect(placed[0].approximate).toBe(true);
    expect(placed[1].approximate).toBe(false);
  });
});

describe("routePlaces", () => {
  const route = {
    from: { name: "Santa Monica", state: "CA" },
    to: { name: "Far End", state: "FL" },
    miles: 500,
    cities: [
      { name: "Phoenix", state: "AZ", mile: 386 },
      { name: "Santa Monica", state: "CA", mile: 0.2 },
      { name: "Los Angeles", state: "CA", mile: 4.7 },
      { name: "Springfield", state: "AZ", mile: 410 },
      { name: "Springfield", state: "AZ", mile: 420 },
    ],
  };

  it("lists the start, the cities in order and the end, each once", () => {
    const places = routePlaces(route);
    expect(places.map((place) => place.id)).toEqual([
      "santa-monica-ca",
      "los-angeles-ca",
      "phoenix-az",
      "springfield-az",
      "springfield-az-2",
      "far-end-fl",
    ]);
    expect(places[0].mile).toBe(0);
    expect(places.at(-1)!.mile).toBe(500);
  });

  it("keeps an end that is not a city in the list", () => {
    const places = routePlaces({ ...route, cities: [] });
    expect(places.map((place) => place.name)).toEqual(["Santa Monica", "Far End"]);
  });

  it("makes URL keys from the name and state", () => {
    expect(placeId("St. Louis", "MO")).toBe("st-louis-mo");
    expect(placeId("Cañon City", "CO")).toBe("canon-city-co");
  });
});

describe("the query in the URL", () => {
  const places = routePlaces({
    from: { name: "Start", state: "CA" },
    to: { name: "End", state: "AZ" },
    miles: 400,
    cities: [{ name: "Middle", state: "CA", mile: 200 }],
  });
  const params = (text: string) => new URLSearchParams(text);

  it("defaults to the two ends, 250 miles and any truck", () => {
    expect(parseQuery(params(""), places)).toEqual({
      from: "start-ca",
      to: "end-az",
      range: 250,
      driver: "any",
    });
    expect(defaultQuery(places)).toEqual(parseQuery(params(""), places));
  });

  it("reads known values and ignores unknown ones", () => {
    expect(parseQuery(params("from=middle-ca&range=400&driver=tesla"), places)).toEqual({
      from: "middle-ca",
      to: "end-az",
      range: 400,
      driver: "tesla",
    });
    expect(parseQuery(params("from=nowhere&range=300&driver=bus"), places)).toEqual(defaultQuery(places));
  });

  it("moves To off From when they are the same", () => {
    expect(parseQuery(params("from=middle-ca&to=middle-ca"), places).to).toBe("end-az");
    expect(parseQuery(params("from=end-az"), places).to).toBe("start-ca");
  });

  it("writes only what differs from the default, and reads back what it wrote", () => {
    expect(queryString(defaultQuery(places), places)).toBe("");
    const query = { from: "end-az", to: "middle-ca", range: 150 as const, driver: "fleet" as const };
    const text = queryString(query, places);
    expect(text).toBe("?from=end-az&to=middle-ca&range=150&driver=fleet");
    expect(parseQuery(params(text.slice(1)), places)).toEqual(query);
  });
});

describe("checkStretch", () => {
  const hubs = [
    at(10, { access: "reservation" }),
    at(60, { access: "any-truck" }),
    at(150, { access: "any-truck", status: "announced" }),
    at(170, { access: "unknown" }),
    at(220, { access: "any-truck", coordsFrom: "city" }),
    at(380, { access: "any-truck" }),
  ];

  it("lists every hub in the stretch and the legs between usable ones, ends included", () => {
    const check = checkStretch(hubs, 5, 300, 250, "any");
    expect(check.length).toBe(295);
    expect(check.stops.map((stop) => stop.mile)).toEqual([10, 60, 150, 170, 220]);
    expect(check.stops.map((stop) => stop.usable)).toEqual([false, true, false, false, true]);
    expect(check.usable).toBe(2);
    expect(check.legs.map((leg) => [leg.from, leg.to])).toEqual([
      [0, 55],
      [55, 215],
      [215, 295],
    ]);
    expect(check.legs[0].start).toBeNull();
    expect(check.legs.at(-1)!.end).toBeNull();
    expect(check.longest.miles).toBe(160);
    expect(check.withinRange).toBe(true);
    expect(check.approximate).toBe(true);
  });

  it("measures against the range in the whole miles the page shows", () => {
    const check = checkStretch([at(150.4)], 0, 300.8, 150, "any");
    expect(check.longestMiles).toBe(150);
    expect(check.withinRange).toBe(true);
    expect(checkStretch([at(151)], 0, 302, 150, "any").withinRange).toBe(false);
  });

  it("makes the whole stretch one leg when no hub is usable", () => {
    const check = checkStretch(
      hubs.filter((entry) => entry.hub.access !== "any-truck"),
      5,
      300,
      250,
      "tesla",
    );
    expect(check.stops).toHaveLength(2);
    expect(check.usable).toBe(0);
    expect(check.legs).toHaveLength(1);
    expect(check.longest).toMatchObject({ from: 0, to: 295, miles: 295, start: null, end: null });
    expect(check.withinRange).toBe(false);
  });

  it("lets a fleet with accounts use hubs by reservation", () => {
    const check = checkStretch(hubs, 5, 300, 250, "fleet");
    expect(check.usable).toBe(3);
    expect(check.legs[0]).toMatchObject({ from: 0, to: 5 });
  });

  it("runs against the mile order when To comes before From", () => {
    const check = checkStretch(hubs, 300, 5, 250, "any");
    expect(check.reversed).toBe(true);
    expect(check.stops.map((stop) => stop.mile)).toEqual([220, 170, 150, 60, 10]);
    expect(check.stops[0].at).toBe(80);
    expect(check.legs.map((leg) => leg.miles)).toEqual([80, 160, 55]);
  });

  it("leaves out hubs outside the stretch, so none is pulled onto an end", () => {
    const check = checkStretch([at(2), at(310)], 5, 300, 250, "any");
    expect(check.stops).toHaveLength(0);
    expect(check.legs).toHaveLength(1);
  });

  it("counts a hub at From or To, which makes no leg of its own", () => {
    const check = checkStretch([at(5), at(300)], 5, 300, 400, "any");
    expect(check.usable).toBe(2);
    expect(check.legs.map((leg) => leg.miles)).toEqual([295]);
  });
});

describe("usableCounts", () => {
  it("counts usable hubs in the stretch for each driver", () => {
    const placed = [
      at(10, { access: "reservation" }),
      at(20, { access: "any-truck" }),
      at(30, { access: "maker-network" }),
      at(40, { access: "unknown" }),
      at(500, { access: "any-truck" }),
    ];
    expect(usableCounts(placed, 0, 100)).toEqual({ any: 1, fleet: 2, tesla: 2 });
  });
});

describe("chargerLine", () => {
  it("adds up plugs by kind, megawatt plugs together", () => {
    expect(
      chargerLine([
        { count: 54, connector: "CCS", kw: 360 },
        { count: 4, connector: "MCS", kw: 1200 },
        { count: 2, connector: "Megacharger", kw: 1200 },
      ]),
    ).toBe("54 CCS, 6 megawatt");
    expect(chargerLine([{ count: 26, connector: null, kw: null }])).toBe("26 chargers");
    expect(chargerLine([{ count: 1, connector: null, kw: null }])).toBe("1 charger");
  });

  it("says when a count is missing", () => {
    expect(chargerLine([])).toBe("Not stated");
    expect(chargerLine([{ count: null, connector: "Megacharger", kw: 750 }])).toBe(
      "Megawatt, count not stated",
    );
    expect(
      chargerLine([
        { count: 12, connector: "CCS", kw: 360 },
        { count: null, connector: "CCS", kw: 240 },
      ]),
    ).toBe("At least 12 CCS");
  });
});
