import { describe, expect, it } from "vitest";
import type { RouteShape } from "@/lib/corridors/place";
import {
  allowanceNote,
  answerLabel,
  beyondRange,
  chargerLine,
  chargersFor,
  checkStretch,
  CITY_ROUTE_MILES,
  correctedSearch,
  DEFAULT_RANGE,
  defaultQuery,
  DRIVERS,
  endsWithoutHub,
  hubAtPlace,
  legMiles,
  noHubSentence,
  ON_ROUTE_MILES,
  parseQuery,
  parseRange,
  wholeRoute,
  placeHubs,
  placeId,
  queryString,
  rangeDifference,
  routePlaces,
  screenStops,
  routesSentence,
  stackMarkers,
  stretchMiles,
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

  it("counts hubs being built and announced as if open when asked, under the same access rules", () => {
    expect(usableBy(hub({ status: "announced", access: "any-truck" }), "any", true)).toBe(true);
    expect(usableBy(hub({ status: "building", access: "account" }), "fleet", true)).toBe(true);
    expect(usableBy(hub({ status: "building", access: "account" }), "any", true)).toBe(false);
    expect(usableBy(hub({ status: "announced", access: "maker-network" }), "tesla", true)).toBe(true);
    for (const driver of ["any", "fleet", "tesla"] as const) {
      expect(usableBy(hub({ status: "announced", access: "unknown" }), driver, true)).toBe(false);
      expect(usableBy(hub({ status: "open", access: "unknown" }), driver, true)).toBe(false);
    }
  });

  it("counts a hub open to any truck with Megachargers for every driver, a Tesla Semi included", () => {
    const ontario = hub({
      access: "any-truck",
      chargers: [
        { count: 4, connector: "CCS", kw: 400 },
        { count: 2, connector: "Megacharger", kw: 750 },
      ],
    });
    for (const driver of DRIVERS) expect(usableBy(ontario, driver)).toBe(true);
  });
});

describe("chargersFor", () => {
  const ccs = { count: 4, connector: "CCS" as const, kw: 400 };
  const mega = { count: 2, connector: "Megacharger" as const, kw: 750 };

  it("gives a Tesla Semi every charger, and any other truck those the hub's access applies to", () => {
    const ontario = hub({ access: "any-truck", chargers: [ccs, mega] });
    expect(chargersFor(ontario, "any")).toEqual([ccs]);
    expect(chargersFor(ontario, "fleet")).toEqual([ccs]);
    expect(chargersFor(ontario, "tesla")).toEqual([ccs, mega]);
    const tesla = hub({ access: "maker-network", chargers: [mega] });
    expect(chargersFor(tesla, "tesla")).toEqual([mega]);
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

  it("gives a hub placed at its city's center 15 miles, and every other hub 5", () => {
    // About 9 miles north of the line: 0.13 degrees of latitude.
    const north = { lng: -99.5, lat: 40.13 };
    const placed = placeHubs(shape, [
      hub({ slug: "city", ...north, coordsFrom: "city" }),
      hub({ slug: "street", ...north, coordsFrom: "geocoder" }),
      hub({ slug: "operator", ...north, coordsFrom: "operator" }),
      hub({ slug: "too-far", lng: -99.5, lat: 40.25, coordsFrom: "city" }),
    ]);
    expect(placed.map((entry) => entry.hub.slug)).toEqual(["city"]);
    expect(placed[0].offMiles).toBeGreaterThan(ON_ROUTE_MILES);
    expect(placed[0].offMiles).toBeLessThan(CITY_ROUTE_MILES);
    expect(placed[0].approximate).toBe(true);
  });

  it("states both allowances in one line of 16 words or fewer", () => {
    const note = allowanceNote();
    expect(note).toContain(`${ON_ROUTE_MILES} miles`);
    expect(note).toContain(`${CITY_ROUTE_MILES} for city centers`);
    expect(note.split(/\s+/).length).toBeLessThanOrEqual(16);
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

  it("adds the towns where hubs sit, in route order, from their first hub to their last", () => {
    const places = routePlaces(route, [
      { name: "Blythe", state: "CA", mile: 240 },
      { name: "Blythe", state: "CA", mile: 235 },
      { name: "Vernon", state: "CA", mile: 16 },
    ]);
    expect(places.map((place) => place.id)).toEqual([
      "santa-monica-ca",
      "los-angeles-ca",
      "vernon-ca",
      "blythe-ca",
      "phoenix-az",
      "springfield-az",
      "springfield-az-2",
      "far-end-fl",
    ]);
    const blythe = places.find((place) => place.id === "blythe-ca")!;
    expect(blythe).toMatchObject({ mile: 235, span: [235, 240], population: null });
  });

  it("stretches a city over its own hubs, and leaves the ends where they are", () => {
    const places = routePlaces(route, [
      { name: "Phoenix", state: "AZ", mile: 378.3 },
      { name: "Phoenix", state: "AZ", mile: 385.89 },
      { name: "Santa Monica", state: "CA", mile: 3 },
    ]);
    expect(places.map((place) => place.id)).toEqual(routePlaces(route).map((place) => place.id));
    expect(places.find((place) => place.id === "phoenix-az")).toMatchObject({
      mile: 386,
      span: [378.3, 386],
    });
    expect(places[0]).toMatchObject({ mile: 0, span: [0, 0] });
  });

  it("makes URL keys from the name and state", () => {
    expect(placeId("St. Louis", "MO")).toBe("st-louis-mo");
    expect(placeId("Cañon City", "CO")).toBe("canon-city-co");
  });
});

describe("stretchMiles", () => {
  const places = routePlaces(
    {
      from: { name: "Start", state: "CA" },
      to: { name: "End", state: "AZ" },
      miles: 400,
      cities: [{ name: "Middle", state: "CA", mile: 100 }],
    },
    [
      { name: "Twin", state: "CA", mile: 235 },
      { name: "Twin", state: "CA", mile: 240 },
    ],
  );
  const place = (id: string) => places.find((entry) => entry.id === id)!;

  it("takes a town of hubs whole, whichever way the stretch runs", () => {
    expect(stretchMiles(place("start-ca"), place("twin-ca"))).toEqual({ fromMile: 0, toMile: 240 });
    expect(stretchMiles(place("twin-ca"), place("end-az"))).toEqual({ fromMile: 235, toMile: 400 });
    expect(stretchMiles(place("end-az"), place("twin-ca"))).toEqual({ fromMile: 400, toMile: 235 });
    expect(stretchMiles(place("twin-ca"), place("middle-ca"))).toEqual({ fromMile: 240, toMile: 100 });
  });

  it("puts both hubs of a town inside a stretch that starts or ends there", () => {
    const hubs = [at(235, { access: "account" }), at(240, { status: "announced" })];
    for (const [from, to] of [
      ["start-ca", "twin-ca"],
      ["twin-ca", "end-az"],
      ["end-az", "twin-ca"],
    ]) {
      const { fromMile, toMile } = stretchMiles(place(from), place(to));
      expect(checkStretch(hubs, fromMile, toMile, 250, "fleet").stops).toHaveLength(2);
    }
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

  it("defaults to the two ends, 250 miles, any truck and open hubs only", () => {
    expect(parseQuery(params(""), places)).toEqual({
      from: "start-ca",
      to: "end-az",
      range: 250,
      driver: "any",
      planned: false,
    });
    expect(defaultQuery(places)).toEqual(parseQuery(params(""), places));
  });

  it("reads known values and ignores unknown ones", () => {
    expect(parseQuery(params("from=middle-ca&range=400&driver=tesla&planned=1"), places)).toEqual({
      from: "middle-ca",
      to: "end-az",
      range: 400,
      driver: "tesla",
      planned: true,
    });
    expect(parseQuery(params("planned=TRUE"), places).planned).toBe(true);
    expect(parseQuery(params("from=nowhere&range=20&driver=bus&planned=yes"), places)).toEqual(
      defaultQuery(places),
    );
  });

  it("takes any whole number of miles from 50 to 1,000 as the range, and the default for anything else", () => {
    for (const [raw, range] of [
      ["200", 200],
      ["50", 50],
      ["1000", 1000],
      [" 300 ", 300],
      ["0200", 200],
    ] as const) {
      expect(parseRange(raw), raw).toBe(range);
      expect(parseQuery(params(`range=${raw}`), places).range, raw).toBe(range);
    }
    for (const raw of ["49", "1001", "-200", "200.5", "2e2", "abc", "", "99999999"]) {
      expect(parseRange(raw), raw).toBeNull();
      expect(parseQuery(params(`range=${encodeURIComponent(raw)}`), places).range, raw).toBe(DEFAULT_RANGE);
    }
    expect(parseRange(null)).toBeNull();
  });

  it("puts the address right when it names what the page could not use, and leaves it alone otherwise", () => {
    const corrected = (search: string) =>
      correctedSearch(search, parseQuery(new URLSearchParams(search), places), places);
    expect(corrected("")).toBeNull();
    expect(corrected("?range=200&driver=tesla")).toBeNull();
    expect(corrected("?range=250&driver=any")).toBeNull();
    expect(corrected("?planned=true")).toBeNull();
    // Out of range, not a number, or spelled another way.
    expect(corrected("?range=20")).toBe("");
    expect(corrected("?range=abc&driver=tesla")).toBe("?driver=tesla");
    expect(corrected("?range=0200")).toBe("?range=200");
    expect(corrected("?range=1200&from=middle-ca")).toBe("?from=middle-ca");
    // Unknown places and drivers fall back, and so does the address; other parameters stay.
    expect(corrected("?from=nowhere&utm_source=mail")).toBe("?utm_source=mail");
    expect(corrected("?driver=bus&planned=no")).toBe("");
    expect(corrected("?from=middle-ca&to=middle-ca")).toBe("?from=middle-ca");
    expect(corrected("?range=200&range=300")).toBe("?range=200");
  });

  it("shares a reversed check with source and trailer restrictions and repairs invalid flags", () => {
    const query = parseQuery(
      params("from=end-az&to=middle-ca&range=310&driver=fleet&planned=1&confirmed=true&excludeBans=1"),
      places,
    );
    expect(query).toMatchObject({ confirmed: true, excludeBans: true, planned: true });
    const search = queryString(query, places);
    expect(search).toBe(
      "?from=end-az&to=middle-ca&range=310&driver=fleet&planned=1&confirmed=1&excludeBans=1",
    );
    expect(parseQuery(params(search), places)).toEqual(query);
    const input = "confirmed=no&excludeBans=true&excludeBans=1&utm_source=fleet";
    expect(correctedSearch(input, parseQuery(params(input), places), places)).toBe(
      "?excludeBans=true&utm_source=fleet",
    );
  });

  it("moves To off From when they are the same", () => {
    expect(parseQuery(params("from=middle-ca&to=middle-ca"), places).to).toBe("end-az");
    expect(parseQuery(params("from=end-az"), places).to).toBe("start-ca");
  });

  it("writes only what differs from the default, and reads back what it wrote", () => {
    expect(queryString(defaultQuery(places), places)).toBe("");
    const query = {
      from: "end-az",
      to: "middle-ca",
      range: 150 as const,
      driver: "fleet" as const,
      planned: false,
    };
    const text = queryString(query, places);
    expect(text).toBe("?from=end-az&to=middle-ca&range=150&driver=fleet");
    expect(parseQuery(params(text.slice(1)), places)).toEqual(query);
    const planned = { ...defaultQuery(places), planned: true };
    expect(queryString(planned, places)).toBe("?planned=1");
    expect(parseQuery(params("planned=1"), places)).toEqual(planned);
  });
});

describe("screenStops", () => {
  const placed = [
    at(0, { confidence: "reported" }),
    at(100, { access: "reservation" }),
    at(210, { status: "announced" }),
    at(300),
  ].map((entry) => ({ ...entry, hub: { ...entry.hub, noTrailers: entry.mile === 300 } }));

  it("applies the same exclusions to access counts, gaps and both endpoints, retaining excluded stops", () => {
    const filtered = screenStops(placed, { confirmed: true, excludeBans: true });
    const [from, to] = routePlaces({
      from: { name: "Origin", state: "CA" },
      to: { name: "Destination", state: "AZ" },
      miles: 300,
      cities: [],
    });
    expect(endsWithoutHub(placed, from, to, "fleet")).toEqual([]);
    expect(endsWithoutHub(filtered, from, to, "fleet")).toEqual([from, to]);
    expect(noHubSentence([from, to], "fleet", true)).toBe(
      "No listed hub near Origin or Destination matches these filters.",
    );
    expect(usableCounts(filtered, 300, 0)).toEqual({ any: 0, fleet: 1, tesla: 0 });
    expect(usableCounts(filtered, 300, 0, true)).toEqual({ any: 1, fleet: 2, tesla: 1 });
    const open = checkStretch(filtered, 300, 0, 150, "fleet");
    expect(open.stops.map((stop) => stop.usable)).toEqual([false, false, true, false]);
    expect(open.longestMiles).toBe(200);
    expect(open.withinRange).toBe(false);
    const scenario = checkStretch(filtered, 300, 0, 150, "fleet", true);
    expect(scenario.stops.map((stop) => stop.usable)).toEqual([false, true, true, false]);
    expect(scenario.longestMiles).toBe(110);
    expect(scenario.withinRange).toBe(true);
    expect(placed[0].excluded).toBeUndefined();
  });

  it("can exclude a stated trailer ban without discarding reports, or vice versa", () => {
    expect(screenStops(placed, { confirmed: true }).map((stop) => stop.excluded)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(screenStops(placed, { excludeBans: true }).map((stop) => stop.excluded)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(screenStops(placed, {}).some((stop) => stop.excluded)).toBe(false);
  });
});

describe("rangeDifference", () => {
  it("uses the same whole miles as the answer and warns when the range is exactly spent", () => {
    expect(rangeDifference(313.6, 250)).toBe("64 mi beyond range");
    expect(rangeDifference(313.6, 400)).toBe("86 mi below range");
    expect(rangeDifference(250.4, 250)).toBe("At the range limit");
    expect(rangeDifference(250.5, 250)).toBe("1 mi beyond range");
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

  it("marks every stretch longer than the range, by the same whole-mile rule", () => {
    expect(beyondRange(150.4, 150)).toBe(false);
    expect(beyondRange(150.5, 150)).toBe(true);
    const check = checkStretch([at(160), at(200)], 0, 380, 150, "any");
    expect(check.legs.map((leg) => beyondRange(leg.miles, 150))).toEqual([true, false, true]);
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

  it("keeps a hub placed at a city's center inside a stretch that ends at that city", () => {
    // The city's mile is stored to a tenth; the hub's own mile lands a few hundredths past it.
    const phoenix = at(385.89, { access: "unknown", status: "announced", coordsFrom: "city" });
    expect(checkStretch([phoenix], 4.7, 385.9, 250, "any").stops).toHaveLength(1);
    expect(checkStretch([phoenix], 385.9, 509, 250, "any").stops).toHaveLength(1);
    expect(checkStretch([at(385.7)], 385.9, 509, 250, "any").stops).toHaveLength(0);
  });

  it("counts a hub at From or To, which makes no leg of its own", () => {
    const check = checkStretch([at(5), at(300)], 5, 300, 400, "any");
    expect(check.usable).toBe(2);
    expect(check.legs.map((leg) => leg.miles)).toEqual([295]);
  });

  it("with hubs being built and announced counted, uses them under the driver, never with unknown access", () => {
    const planned = [
      at(60, { access: "any-truck" }),
      at(150, { access: "any-truck", status: "announced" }),
      at(170, { access: "unknown", status: "building" }),
      at(200, { access: "account", status: "building" }),
      at(250, { access: "maker-network", status: "announced" }),
    ];
    const off = checkStretch(planned, 0, 300, 250, "any");
    expect(off.stops.map((stop) => stop.usable)).toEqual([true, false, false, false, false]);
    expect(off.longest).toMatchObject({ from: 60, to: 300, miles: 240 });

    const on = checkStretch(planned, 0, 300, 250, "any", true);
    expect(on.stops.map((stop) => stop.usable)).toEqual([true, true, false, false, false]);
    expect(on.usable).toBe(2);
    expect(on.legs.map((leg) => leg.miles)).toEqual([60, 90, 150]);
    expect(on.longest).toMatchObject({ from: 150, to: 300, miles: 150 });
    expect(on.longest.start?.hub.status).toBe("announced");

    expect(checkStretch(planned, 0, 300, 250, "fleet", true).usable).toBe(3);
    expect(checkStretch(planned, 0, 300, 250, "tesla", true).usable).toBe(3);
    // Off is the default.
    expect(checkStretch(planned, 0, 300, 250, "fleet").usable).toBe(1);
  });
});

describe("a hub at each end of a stretch", () => {
  const place = (name: string, mile: number, span: [number, number] = [mile, mile]) => ({
    id: name.toLowerCase(),
    name,
    state: "AZ",
    mile,
    span,
    population: null,
  });
  const start = place("Los Angeles", 0);
  const phoenix = place("Phoenix", 381);

  it("counts a hub the driver may use within the on-route allowance of the place, past its end too", () => {
    expect(hubAtPlace([at(384)], phoenix, "any")).toBe(true);
    expect(hubAtPlace([at(381 + ON_ROUTE_MILES + 1)], phoenix, "any")).toBe(false);
    expect(hubAtPlace([at(381 - CITY_ROUTE_MILES + 1, { coordsFrom: "city" })], phoenix, "any")).toBe(true);
    // A town of hubs covers all of them.
    expect(hubAtPlace([at(30)], place("Ontario", 20, [20, 40]), "any")).toBe(true);
  });

  it("counts only hubs the driver may use, and those not open only when asked", () => {
    expect(hubAtPlace([at(381, { access: "maker-network" })], phoenix, "any")).toBe(false);
    expect(hubAtPlace([at(381, { access: "maker-network" })], phoenix, "tesla")).toBe(true);
    expect(hubAtPlace([at(381, { status: "announced" })], phoenix, "any")).toBe(false);
    expect(hubAtPlace([at(381, { status: "announced" })], phoenix, "any", true)).toBe(true);
  });

  it("says plainly which ends have none, whether or not the longest stretch reaches them", () => {
    const placed = [at(67), at(200)];
    expect(endsWithoutHub(placed, start, phoenix, "any").map((end) => end.name)).toEqual([
      "Los Angeles",
      "Phoenix",
    ]);
    expect(noHubSentence(endsWithoutHub(placed, start, phoenix, "any"), "any")).toBe(
      "No listed hub near Los Angeles or Phoenix is open to any truck.",
    );
    expect(noHubSentence([phoenix], "tesla")).toBe("No listed hub near Phoenix is open to a Tesla Semi.");
    expect(noHubSentence(endsWithoutHub([at(2), at(380)], start, phoenix, "any"), "any")).toBeNull();
  });

  it("adds its sentence to a stretch within range that ends with nowhere to charge", () => {
    // San Bernardino at mile 67 to Phoenix at 381: 314 miles, within 400, and no hub at Phoenix.
    const placed = [at(67)];
    const check = checkStretch(placed, 0, 381, 400, "any");
    expect(check.withinRange).toBe(true);
    expect(check.longest.end).toBeNull();
    expect(noHubSentence(endsWithoutHub(placed, start, phoenix, "any"), "any")).toContain("Phoenix");
  });
});

describe("wholeRoute", () => {
  it("is the whole interstate when no hub counts, or the longest gap runs its whole length", () => {
    expect(wholeRoute(null, 2384)).toBe(true);
    expect(wholeRoute(770.2, 770.4)).toBe(true);
    expect(wholeRoute(314, 770)).toBe(false);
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

  it("counts hubs being built and announced for each driver when asked, and never unknown access", () => {
    const placed = [
      at(10, { access: "reservation", status: "building" }),
      at(20, { access: "any-truck" }),
      at(25, { access: "any-truck", status: "announced" }),
      at(30, { access: "maker-network", status: "announced" }),
      at(40, { access: "unknown", status: "announced" }),
    ];
    expect(usableCounts(placed, 0, 100)).toEqual({ any: 1, fleet: 1, tesla: 1 });
    expect(usableCounts(placed, 0, 100, true)).toEqual({ any: 2, fleet: 3, tesla: 3 });
  });
});

describe("answerLabel", () => {
  it("is a label of at most 8 words for every driver", () => {
    for (const driver of DRIVERS) {
      expect(answerLabel(driver).split(/\s+/).length).toBeLessThanOrEqual(8);
    }
    expect(answerLabel("any")).toBe("Longest charging gap for any truck");
  });
});

describe("legMiles", () => {
  it("gives whole miles, and says when hubs are under a mile apart", () => {
    expect(legMiles(313.6)).toBe("314");
    expect(legMiles(1234.4)).toBe("1,234");
    expect(legMiles(0.2)).toBe("Under 1");
  });
});

describe("routesSentence", () => {
  it("summarizes listed coverage and unrestricted access in 30 words or fewer", () => {
    expect(routesSentence(25, 14, 9)).toBe(
      "ChargeFleet lists open hubs along 14 of 25 interstates. On 9 of those routes, at least one hub accepts any truck.",
    );
    expect(routesSentence(25, 25, 25)).toBe(
      "ChargeFleet lists hubs open to any truck along all 25 interstates.",
    );
    expect(routesSentence(25, 3, 0)).toBe(
      "ChargeFleet lists open hubs along 3 of 25 interstates. None is listed as open to any truck.",
    );
    expect(routesSentence(25, 0, 0)).toBe(
      "No open hubs are listed along the 25 interstates ChargeFleet tracks.",
    );
    for (const text of [routesSentence(25, 14, 9), routesSentence(25, 25, 25)]) {
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(30);
    }
  });
});

describe("stackMarkers", () => {
  const options = { width: 300, pitch: 14 };

  it("keeps apart dots on the line, and off the end ticks", () => {
    expect(
      stackMarkers(
        [
          { x: 50, usable: true },
          { x: 150, usable: false },
        ],
        options,
      ),
    ).toEqual([0, 0]);
    // A dot at the very start or end would sit on a tick, so it drops a lane.
    expect(
      stackMarkers(
        [
          { x: 0, usable: true },
          { x: 300, usable: false },
        ],
        options,
      ),
    ).toEqual([1, 1]);
  });

  it("stacks crowded dots under the line, usable ones first", () => {
    const xs = [10, 11, 12, 30];
    const lanes = stackMarkers(
      [
        { x: 10, usable: false },
        { x: 11, usable: true },
        { x: 12, usable: true },
        { x: 30, usable: false },
      ],
      options,
    );
    expect(lanes).toEqual([2, 0, 1, 0]);
    // No two dots in one lane are closer than a dot's width.
    for (let a = 0; a < xs.length; a += 1)
      for (let b = a + 1; b < xs.length; b += 1)
        if (lanes[a] === lanes[b]) expect(Math.abs(xs[a] - xs[b])).toBeGreaterThanOrEqual(14);
  });

  it("stops at the last lane", () => {
    const lanes = stackMarkers(
      Array.from({ length: 12 }, () => ({ x: 100, usable: false })),
      { ...options, maxLanes: 4 },
    );
    expect(Math.max(...lanes)).toBe(3);
  });
});

describe("chargerLine", () => {
  it("separates MCS plugs from Tesla Megachargers", () => {
    expect(
      chargerLine([
        { count: 54, connector: "CCS", kw: 360 },
        { count: 4, connector: "MCS", kw: 1200 },
        { count: 2, connector: "Megacharger", kw: 1200 },
      ]),
    ).toBe("54 CCS, 4 MCS, 2 Megachargers");
    expect(chargerLine([{ count: 26, connector: null, kw: null }])).toBe("26 chargers");
    expect(chargerLine([{ count: 1, connector: null, kw: null }])).toBe("1 charger");
  });

  it("says when a count is missing", () => {
    expect(chargerLine([])).toBe("Not stated");
    expect(chargerLine([{ count: null, connector: "Megacharger", kw: 750 }])).toBe(
      "Megachargers, count not stated",
    );
    expect(
      chargerLine([
        { count: 12, connector: "CCS", kw: 360 },
        { count: null, connector: "CCS", kw: 240 },
      ]),
    ).toBe("At least 12 CCS");
  });
});
