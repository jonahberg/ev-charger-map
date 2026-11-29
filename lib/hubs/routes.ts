/**
 * Hubs along one interstate, and the stretches a truck would drive between the
 * hubs it may use. Pure functions over plain data, so they run on the server,
 * in the browser and in tests alike.
 *
 * What this measures, and what it does not: it places each hub on one
 * interstate's centerline and measures miles along that centerline between
 * hubs. It is not routing. It does not model charge level, payload, grades,
 * weather, traffic, the detour from the interstate to the hub, or whether a
 * charger is free when the truck arrives. A hub within ON_ROUTE_MILES of the
 * centerline, in a straight line, counts as on the interstate; its mile is the
 * nearest point on the centerline. A hub placed at its city's center is
 * flagged approximate, since its mile can be off by the distance from the
 * city's center to the hub.
 */
import { gapsAlong, longestGap } from "@/lib/corridors/analysis";
import { locateOnRoute, ON_ROUTE_MILES, type RouteShape } from "@/lib/corridors/place";
import type { Hub, HubAccess, HubChargers } from "./types";

export { ON_ROUTE_MILES };

/** Who is driving: decides which hubs count as usable. */
export type Driver = "any" | "fleet" | "tesla";

export const DRIVERS: readonly Driver[] = ["any", "fleet", "tesla"];

export const DRIVER_LABEL: Record<Driver, string> = {
  any: "Any truck",
  fleet: "Fleet with accounts",
  tesla: "Tesla Semi",
};

/** The words that finish "a hub open to ...". */
export const DRIVER_OPEN_TO: Record<Driver, string> = {
  any: "any truck",
  fleet: "a fleet with accounts",
  tesla: "a Tesla Semi",
};

/**
 * The access values each driver may use. A hub whose access no source states
 * ("unknown") never counts. "maker-network" is Tesla's Semi network while it
 * is the only truck maker's network on the list (see ACCESS_LABEL in ./labels).
 */
const DRIVER_ACCESS: Record<Driver, readonly HubAccess[]> = {
  any: ["any-truck"],
  fleet: ["any-truck", "reservation", "account"],
  tesla: ["any-truck", "maker-network"],
};

/** Truck ranges a reader can pick, in miles. */
export const RANGES = [150, 250, 400] as const;
export type Range = (typeof RANGES)[number];
export const DEFAULT_RANGE: Range = 250;
export const DEFAULT_DRIVER: Driver = "any";

/** Only open hubs count, and only those whose access the driver may use. */
export function usableBy(hub: Pick<Hub, "status" | "access">, driver: Driver): boolean {
  return hub.status === "open" && DRIVER_ACCESS[driver].includes(hub.access);
}

export interface PlacedHub<H> {
  hub: H;
  /** Miles along the centerline from the interstate's start. */
  mile: number;
  /** Straight-line miles from the hub's point to the centerline. */
  offMiles: number;
  /** The point is its city's center, so the mile is approximate. */
  approximate: boolean;
}

type Placeable = Pick<Hub, "lat" | "lng" | "coordsFrom">;

/**
 * Every hub within `maxMiles` of the interstate, in route order (then nearest
 * first). Hubs without a point are skipped.
 */
export function placeHubs<H extends Placeable>(
  shape: RouteShape,
  hubs: readonly H[],
  maxMiles = ON_ROUTE_MILES,
): PlacedHub<H>[] {
  const placed: PlacedHub<H>[] = [];
  for (const hub of hubs) {
    if (hub.lat === null || hub.lng === null) continue;
    const hit = locateOnRoute(shape, [hub.lng, hub.lat], maxMiles);
    if (!hit) continue;
    placed.push({ hub, mile: hit.mile, offMiles: hit.offMiles, approximate: hub.coordsFrom === "city" });
  }
  return placed.sort((a, b) => a.mile - b.mile || a.offMiles - b.offMiles);
}

/** A place a stretch can start or end at: one of the interstate's two ends, or a city along it. */
export interface RoutePlace {
  /** URL key, from the name and state, e.g. "los-angeles-ca". */
  id: string;
  name: string;
  state: string;
  mile: number;
  /** For choosing which labels to draw; null for an end too small to be in the city list. */
  population: number | null;
}

export function placeId(name: string, state: string): string {
  return `${name} ${state}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface RouteEnds {
  from: { name: string; state: string };
  to: { name: string; state: string };
  miles: number;
  cities: readonly { name: string; state: string; mile: number; population?: number }[];
}

/**
 * The interstate's start (mile 0), the cities along it and its far end, in
 * route order. An end that is also in the city list appears once, at the end's
 * mile. A name that repeats gets a numbered key.
 */
export function routePlaces(route: RouteEnds): RoutePlace[] {
  const end = (place: { name: string; state: string }, mile: number): RoutePlace => {
    const id = placeId(place.name, place.state);
    const city = route.cities.find((entry) => placeId(entry.name, entry.state) === id);
    return { id, name: place.name, state: place.state, mile, population: city?.population ?? null };
  };
  const start = end(route.from, 0);
  const finish = end(route.to, route.miles);
  const seen = new Set([start.id, finish.id]);
  const middle: RoutePlace[] = [];
  for (const city of [...route.cities].sort((a, b) => a.mile - b.mile)) {
    let id = placeId(city.name, city.state);
    if (id === start.id || id === finish.id) continue;
    for (let n = 2; seen.has(id); n += 1) id = `${placeId(city.name, city.state)}-${n}`;
    seen.add(id);
    middle.push({
      id,
      name: city.name,
      state: city.state,
      mile: Math.min(Math.max(city.mile, 0), route.miles),
      population: city.population ?? null,
    });
  }
  return [start, ...middle, finish];
}

/** The stretch a reader asked about, as the URL holds it. */
export interface StretchQuery {
  from: string;
  to: string;
  range: Range;
  driver: Driver;
}

export function defaultQuery(places: readonly RoutePlace[]): StretchQuery {
  return {
    from: places[0].id,
    to: places[places.length - 1].id,
    range: DEFAULT_RANGE,
    driver: DEFAULT_DRIVER,
  };
}

/**
 * Reads `from`, `to`, `range` and `driver` from a query string. Anything
 * missing or unknown falls back to the default. When From and To are the same
 * place, To moves to the interstate's far end, or to its start when From is
 * the far end.
 */
export function parseQuery(
  params: { get(name: string): string | null },
  places: readonly RoutePlace[],
): StretchQuery {
  const fallback = defaultQuery(places);
  const known = (id: string | null) => (id && places.some((place) => place.id === id) ? id : null);
  const from = known(params.get("from")) ?? fallback.from;
  let to = known(params.get("to")) ?? fallback.to;
  if (to === from) to = from === fallback.to ? fallback.from : fallback.to;
  const range = RANGES.find((value) => String(value) === params.get("range")) ?? DEFAULT_RANGE;
  const driver = DRIVERS.find((value) => value === params.get("driver")) ?? DEFAULT_DRIVER;
  return { from, to, range, driver };
}

/** The query string for a stretch, with defaults left out: "" when everything is the default. */
export function queryString(query: StretchQuery, places: readonly RoutePlace[]): string {
  const fallback = defaultQuery(places);
  const params = new URLSearchParams();
  if (query.from !== fallback.from) params.set("from", query.from);
  if (query.to !== fallback.to) params.set("to", query.to);
  if (query.range !== fallback.range) params.set("range", String(query.range));
  if (query.driver !== fallback.driver) params.set("driver", query.driver);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export interface StretchStop<H> extends PlacedHub<H> {
  /** Miles from the start of the stretch, in the direction of travel. */
  at: number;
  usable: boolean;
}

/** A leg between two usable stops, or between one and an end of the stretch. */
export interface Leg<H> {
  /** Miles from the start of the stretch. */
  from: number;
  to: number;
  miles: number;
  /** The usable hub at each end, or null where the leg runs to an end of the stretch. */
  start: StretchStop<H> | null;
  end: StretchStop<H> | null;
}

export interface StretchCheck<H> {
  /** Miles from From to To along the interstate. */
  length: number;
  /** To comes before From along the interstate, so the stretch runs against its mile order. */
  reversed: boolean;
  /** Every placed hub inside the stretch, usable or not, in the order a truck meets them. */
  stops: StretchStop<H>[];
  /** How many of the stops the driver may use. */
  usable: number;
  /** From the start to the first usable hub, between usable hubs, and from the last one to the end. */
  legs: Leg<H>[];
  /** The longest leg; ties go to the first along the stretch. */
  longest: Leg<H>;
  /** The longest leg in whole miles, as the page shows it. */
  longestMiles: number;
  /** The longest leg, in whole miles, is no longer than the range. */
  withinRange: boolean;
  /** One end of the longest leg is a hub placed at its city's center. */
  approximate: boolean;
}

const EPSILON = 1e-6;

/**
 * The hubs between two miles of an interstate, the legs between those the
 * driver may use, and the longest leg against the range. Hubs being built or
 * announced, and hubs with unknown access, are listed but never usable.
 */
export function checkStretch<H extends Pick<Hub, "status" | "access">>(
  placed: readonly PlacedHub<H>[],
  fromMile: number,
  toMile: number,
  range: number,
  driver: Driver,
): StretchCheck<H> {
  const reversed = toMile < fromMile;
  const length = Math.abs(toMile - fromMile);
  const low = Math.min(fromMile, toMile);
  const high = Math.max(fromMile, toMile);
  const stops: StretchStop<H>[] = placed
    .filter((entry) => entry.mile >= low - EPSILON && entry.mile <= high + EPSILON)
    .map((entry) => ({
      ...entry,
      at: Math.min(Math.max(reversed ? fromMile - entry.mile : entry.mile - fromMile, 0), length),
      usable: usableBy(entry.hub, driver),
    }))
    .sort((a, b) => a.at - b.at || Number(b.usable) - Number(a.usable) || a.offMiles - b.offMiles);
  const usableStops = stops.filter((stop) => stop.usable);
  // Only stops inside the stretch go in, so gapsAlong never clamps a hub onto an end.
  const legs: Leg<H>[] = gapsAlong(
    length,
    usableStops.map((stop) => ({ mile: stop.at, site: stop })),
  );
  const longest = longestGap(legs) ?? { from: 0, to: length, miles: length, start: null, end: null };
  const longestMiles = Math.round(longest.miles);
  return {
    length,
    reversed,
    stops,
    usable: usableStops.length,
    legs,
    longest,
    longestMiles,
    withinRange: longestMiles <= range,
    approximate: Boolean(longest.start?.approximate || longest.end?.approximate),
  };
}

/** Usable hubs between two miles, for each driver: the counts the "who is driving" control carries. */
export function usableCounts(
  placed: readonly PlacedHub<Pick<Hub, "status" | "access">>[],
  fromMile: number,
  toMile: number,
): Record<Driver, number> {
  const low = Math.min(fromMile, toMile) - EPSILON;
  const high = Math.max(fromMile, toMile) + EPSILON;
  const inside = placed.filter((entry) => entry.mile >= low && entry.mile <= high);
  return Object.fromEntries(
    DRIVERS.map((driver) => [driver, inside.filter((entry) => usableBy(entry.hub, driver)).length]),
  ) as Record<Driver, number>;
}

/**
 * A hub's chargers in a few words: plugs by kind, megawatt plugs (MCS and
 * Megacharger) together. "54 CCS, 6 megawatt", "26 chargers", "Not stated".
 */
export function chargerLine(chargers: readonly HubChargers[]): string {
  if (!chargers.length) return "Not stated";
  const kinds = new Map<string, { count: number; partial: boolean }>();
  for (const entry of chargers) {
    const kind =
      entry.connector === "MCS" || entry.connector === "Megacharger"
        ? "megawatt"
        : entry.connector === null || entry.connector === "other"
          ? "chargers"
          : entry.connector;
    const total = kinds.get(kind) ?? { count: 0, partial: false };
    if (entry.count === null) total.partial = true;
    else total.count += entry.count;
    kinds.set(kind, total);
  }
  const line = [...kinds]
    .map(([kind, { count, partial }]) => {
      if (count === 0 && partial) return `${kind}, count not stated`;
      const name = kind === "chargers" && count === 1 ? "charger" : kind;
      return `${partial ? "at least " : ""}${count} ${name}`;
    })
    .join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}
