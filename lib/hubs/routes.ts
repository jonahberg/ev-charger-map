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
 * city's center to the hub, and gets the wider CITY_ROUTE_MILES allowance:
 * a city's center can sit miles from the interstate that runs through it.
 */
import { formatNumber } from "@/lib/format";
import { SITE } from "@/lib/site";
import { gapsAlong, longestGap } from "@/lib/corridors/analysis";
import { locateOnRoute, ON_ROUTE_MILES, type RouteShape } from "@/lib/corridors/place";
import { offeredChargers } from "./chargers";
import type { Hub, HubAccess, HubChargers } from "./types";

export { ON_ROUTE_MILES };

/** How far from the centerline a hub placed at its city's center may be and still count as on the interstate. */
export const CITY_ROUTE_MILES = 15;

/**
 * Places' miles are stored to a tenth of a mile, so a hub at a place's own
 * point can land a few hundredths past it. Within this much, it is inside.
 */
const MILE_TOLERANCE = 0.05;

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
 * A Tesla Semi counts a hub open to any truck too, Megachargers or not (TA
 * Ontario has both); its Megachargers only add to what the Semi may use there.
 */
const DRIVER_ACCESS: Record<Driver, readonly HubAccess[]> = {
  any: ["any-truck"],
  fleet: ["any-truck", "reservation", "account"],
  tesla: ["any-truck", "maker-network"],
};

/**
 * The chargers a driver may use at a hub: every one for a Tesla Semi, and for
 * any other truck those the hub's access applies to (not its Megachargers).
 */
export function chargersFor<H extends Pick<Hub, "access" | "chargers">>(
  hub: H,
  driver: Driver,
): HubChargers[] {
  return driver === "tesla" ? [...hub.chargers] : offeredChargers(hub);
}

/** A truck's range in whole miles, from MIN_RANGE to MAX_RANGE. */
export type Range = number;

/** The ranges offered as one press, in miles; any whole number from MIN_RANGE to MAX_RANGE can be typed. */
export const RANGES = [150, 250, 400] as const;
export const MIN_RANGE = 50;
export const MAX_RANGE = 1000;
export const DEFAULT_RANGE: Range = 250;
export const DEFAULT_DRIVER: Driver = "any";

/** A range as the URL gives it: a whole number of miles from MIN_RANGE to MAX_RANGE, or null for anything else. */
export function parseRange(raw: string | null | undefined): Range | null {
  const text = raw?.trim() ?? "";
  if (!/^\d{1,5}$/.test(text)) return null;
  const miles = Number(text);
  return miles >= MIN_RANGE && miles <= MAX_RANGE ? miles : null;
}

/**
 * Only open hubs count, and only those whose access the driver may use. With
 * `planned`, hubs being built and announced count too, as if they were open;
 * a hub whose access no source states still never counts.
 */
export function usableBy(hub: Pick<Hub, "status" | "access">, driver: Driver, planned = false): boolean {
  return (planned || hub.status === "open") && DRIVER_ACCESS[driver].includes(hub.access);
}

/** The query parameter that turns on counting hubs being built and announced. */
export const PLANNED_PARAM = "planned";

/** The switch's label, the same whether it is on or off. */
export const PLANNED_LABEL = "Include planned hubs";

export interface StopFilters {
  /** Ignore open hubs that have no current confirmation from the operator or host. */
  confirmed?: boolean;
  /** Omit explicit bans. An unstated policy is not proof that the hub accepts trailers. */
  excludeBans?: boolean;
}

export interface PlacedHub<H> {
  hub: H;
  /** Remains visible in the stop list but cannot shorten a gap or satisfy an endpoint. */
  excluded?: boolean;
  /** Miles along the centerline from the interstate's start. */
  mile: number;
  /** Straight-line miles from the hub's point to the centerline. */
  offMiles: number;
  /** The point is its city's center, so the mile is approximate. */
  approximate: boolean;
}

/**
 * Apply source and trailer preferences once, before checking the stretch, the
 * driver counts or nearby hubs at either end. Never change the published access.
 */
export function screenStops<H extends { confidence: Hub["confidence"]; noTrailers: boolean }>(
  placed: readonly PlacedHub<H>[],
  filters: StopFilters,
): PlacedHub<H>[] {
  return placed.map((entry) => ({
    ...entry,
    excluded: Boolean(
      (filters.confirmed && entry.hub.confidence === "reported") ||
      (filters.excludeBans && entry.hub.noTrailers),
    ),
  }));
}

type Placeable = Pick<Hub, "lat" | "lng" | "coordsFrom">;

/**
 * Every hub within `maxMiles` of the interstate, or `cityMiles` for a hub
 * placed at its city's center, in route order (then nearest first). Hubs
 * without a point are skipped.
 */
export function placeHubs<H extends Placeable>(
  shape: RouteShape,
  hubs: readonly H[],
  maxMiles = ON_ROUTE_MILES,
  cityMiles = CITY_ROUTE_MILES,
): PlacedHub<H>[] {
  const placed: PlacedHub<H>[] = [];
  for (const hub of hubs) {
    if (hub.lat === null || hub.lng === null) continue;
    const approximate = hub.coordsFrom === "city";
    const hit = locateOnRoute(
      shape,
      [hub.lng, hub.lat],
      approximate ? Math.max(maxMiles, cityMiles) : maxMiles,
    );
    if (!hit) continue;
    placed.push({ hub, mile: hit.mile, offMiles: hit.offMiles, approximate });
  }
  return placed.sort((a, b) => a.mile - b.mile || a.offMiles - b.offMiles);
}

/** The one line of small print that states both allowances. */
export function allowanceNote(): string {
  return `Hubs within ${ON_ROUTE_MILES} miles of the interstate, or ${CITY_ROUTE_MILES} for city centers. Mileage excludes detours.`;
}

/**
 * A place a stretch can start or end at: one of the interstate's two ends, a
 * city along it, or a town where hubs on it sit.
 */
export interface RoutePlace {
  /** URL key, from the name and state, e.g. "los-angeles-ca". */
  id: string;
  name: string;
  state: string;
  /** Where the place sits along the interstate: its first mile, for a town of hubs. */
  mile: number;
  /**
   * The miles the place covers: from its first hub to its last where hubs in
   * that town sit on the interstate, so a stretch that starts or ends there
   * takes them all in. Just its mile for the two ends of the interstate.
   */
  span: [number, number];
  /** For choosing which labels to draw; null for an end too small to be in the city list, or a town of hubs. */
  population: number | null;
}

/** A town with hubs on the interstate, at the mile of each of them. */
export interface HubTown {
  name: string;
  state: string;
  mile: number;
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
 * The interstate's start (mile 0), the cities along it, the towns where its
 * hubs sit, and its far end, in route order. An end that is also in the city
 * list appears once, at the end's mile. A name that repeats in the city list
 * gets a numbered key. A town of hubs that is already a city stretches that
 * city's span over its hubs; any other town is added, from its first hub to
 * its last. The two ends keep their own mile.
 */
export function routePlaces(route: RouteEnds, towns: readonly HubTown[] = []): RoutePlace[] {
  const clamp = (mile: number) => Math.min(Math.max(mile, 0), route.miles);
  const end = (place: { name: string; state: string }, mile: number): RoutePlace => {
    const id = placeId(place.name, place.state);
    const city = route.cities.find((entry) => placeId(entry.name, entry.state) === id);
    return {
      id,
      name: place.name,
      state: place.state,
      mile,
      span: [mile, mile],
      population: city?.population ?? null,
    };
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
    const mile = clamp(city.mile);
    middle.push({
      id,
      name: city.name,
      state: city.state,
      mile,
      span: [mile, mile],
      population: city.population ?? null,
    });
  }
  const added = new Set<string>();
  for (const town of towns) {
    const id = placeId(town.name, town.state);
    if (id === start.id || id === finish.id) continue;
    const mile = clamp(town.mile);
    const known = middle.find((place) => place.id === id);
    if (known) {
      known.span = [Math.min(known.span[0], mile), Math.max(known.span[1], mile)];
      // A town known only from its hubs sits at its first hub; a city keeps its own mile.
      if (added.has(id)) known.mile = known.span[0];
      continue;
    }
    added.add(id);
    middle.push({ id, name: town.name, state: town.state, mile, span: [mile, mile], population: null });
  }
  middle.sort((a, b) => a.mile - b.mile);
  return [start, ...middle, finish];
}

/**
 * The miles a stretch runs between, in the direction of travel. A place that
 * spans several hubs is taken whole: the stretch leaves from its near side
 * and arrives at its far side, so every hub in the two towns is inside.
 */
export function stretchMiles(from: RoutePlace, to: RoutePlace): { fromMile: number; toMile: number } {
  const forward = to.mile >= from.mile;
  return forward
    ? { fromMile: from.span[0], toMile: to.span[1] }
    : { fromMile: from.span[1], toMile: to.span[0] };
}

/** The stretch a reader asked about, as the URL holds it. */
export interface StretchQuery extends StopFilters {
  from: string;
  to: string;
  range: Range;
  driver: Driver;
  /** Count hubs being built and announced as if they were open. Off by default. */
  planned: boolean;
}

export function defaultQuery(places: readonly RoutePlace[]): StretchQuery {
  return {
    from: places[0].id,
    to: places[places.length - 1].id,
    range: DEFAULT_RANGE,
    driver: DEFAULT_DRIVER,
    planned: false,
  };
}

/**
 * Reads the stretch, range, driver and stop filters from a query string.
 * Anything missing or unknown falls back to the default; `range` is any whole
 * number of miles from MIN_RANGE to MAX_RANGE; `planned` is on for "1" or
 * "true". When From and To are the same place, To moves to the interstate's
 * far end, or to its start when From is the far end.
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
  const range = parseRange(params.get("range")) ?? DEFAULT_RANGE;
  const driver = DRIVERS.find((value) => value === params.get("driver")) ?? DEFAULT_DRIVER;
  const enabled = (name: string) => ["1", "true"].includes(params.get(name)?.toLowerCase() ?? "");
  return {
    from,
    to,
    range,
    driver,
    planned: enabled(PLANNED_PARAM),
    ...(enabled("confirmed") && { confirmed: true }),
    ...(enabled("excludeBans") && { excludeBans: true }),
  };
}

const QUERY_KEYS = ["from", "to", "range", "driver", PLANNED_PARAM, "confirmed", "excludeBans"] as const;

/**
 * The query string to put back in the address when it names something the
 * page did not use, such as `range=20` or an unknown place: each of the
 * stretch's own parameters the address gives is rewritten to what the page
 * shows, or dropped where the page fell back to the default. Other parameters
 * are kept. Null when the address already says what the page shows.
 */
export function correctedSearch(
  search: string,
  query: StretchQuery,
  places: readonly RoutePlace[],
): string | null {
  const fallback = defaultQuery(places);
  const shown: Record<QueryKey, string> = {
    from: query.from,
    to: query.to,
    range: String(query.range),
    driver: query.driver,
    planned: query.planned ? "1" : "",
    confirmed: query.confirmed ? "1" : "",
    excludeBans: query.excludeBans ? "1" : "",
  };
  const isDefault: Record<QueryKey, boolean> = {
    from: query.from === fallback.from,
    to: query.to === fallback.to,
    range: query.range === fallback.range,
    driver: query.driver === fallback.driver,
    planned: !query.planned,
    confirmed: !query.confirmed,
    excludeBans: !query.excludeBans,
  };
  const next = new URLSearchParams();
  const seen = new Set<QueryKey>();
  let changed = false;
  for (const [name, raw] of new URLSearchParams(search)) {
    if (!isQueryKey(name)) {
      next.append(name, raw);
      continue;
    }
    // The page reads the first of a repeated parameter; the rest go.
    if (seen.has(name)) {
      changed = true;
      continue;
    }
    seen.add(name);
    const right =
      name === PLANNED_PARAM || name === "confirmed" || name === "excludeBans"
        ? shown[name] === "1" && ["1", "true"].includes(raw.toLowerCase())
        : raw === shown[name];
    if (right) {
      next.set(name, raw);
      continue;
    }
    changed = true;
    if (!isDefault[name]) next.set(name, shown[name]);
  }
  if (!changed) return null;
  const text = next.toString();
  return text ? `?${text}` : "";
}

type QueryKey = (typeof QUERY_KEYS)[number];

const isQueryKey = (name: string): name is QueryKey => (QUERY_KEYS as readonly string[]).includes(name);

/** The query string for a stretch, with defaults left out: "" when everything is the default. */
export function queryString(query: StretchQuery, places: readonly RoutePlace[]): string {
  const fallback = defaultQuery(places);
  const params = new URLSearchParams();
  if (query.from !== fallback.from) params.set("from", query.from);
  if (query.to !== fallback.to) params.set("to", query.to);
  if (query.range !== fallback.range) params.set("range", String(query.range));
  if (query.driver !== fallback.driver) params.set("driver", query.driver);
  if (query.planned) params.set(PLANNED_PARAM, "1");
  if (query.confirmed) params.set("confirmed", "1");
  if (query.excludeBans) params.set("excludeBans", "1");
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

/** A stretch, in whole miles as the page shows it, is longer than the truck's range. */
export function beyondRange(miles: number, range: number): boolean {
  return Math.round(miles) > range;
}

/**
 * The hubs between two miles of an interstate, the legs between those the
 * driver may use, and the longest leg against the range. Hubs being built or
 * announced are listed, and usable only with `planned`; hubs with unknown
 * access are listed but never usable.
 */
export function checkStretch<H extends Pick<Hub, "status" | "access">>(
  placed: readonly PlacedHub<H>[],
  fromMile: number,
  toMile: number,
  range: number,
  driver: Driver,
  planned = false,
): StretchCheck<H> {
  const reversed = toMile < fromMile;
  const length = Math.abs(toMile - fromMile);
  const low = Math.min(fromMile, toMile);
  const high = Math.max(fromMile, toMile);
  const stops: StretchStop<H>[] = placed
    .filter((entry) => entry.mile >= low - MILE_TOLERANCE && entry.mile <= high + MILE_TOLERANCE)
    .map((entry) => ({
      ...entry,
      at: Math.min(Math.max(reversed ? fromMile - entry.mile : entry.mile - fromMile, 0), length),
      usable: !entry.excluded && usableBy(entry.hub, driver, planned),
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
    withinRange: !beyondRange(longest.miles, range),
    approximate: Boolean(longest.start?.approximate || longest.end?.approximate),
  };
}

/**
 * Usable hubs between two miles, for each driver: the counts the "who is
 * driving" control carries. With `planned`, hubs being built and announced count.
 */
export function usableCounts(
  placed: readonly PlacedHub<Pick<Hub, "status" | "access">>[],
  fromMile: number,
  toMile: number,
  planned = false,
): Record<Driver, number> {
  const low = Math.min(fromMile, toMile) - MILE_TOLERANCE;
  const high = Math.max(fromMile, toMile) + MILE_TOLERANCE;
  const inside = placed.filter((entry) => !entry.excluded && entry.mile >= low && entry.mile <= high);
  return Object.fromEntries(
    DRIVERS.map((driver) => [driver, inside.filter((entry) => usableBy(entry.hub, driver, planned)).length]),
  ) as Record<Driver, number>;
}

/**
 * Whether a hub the driver may use is at a place on the interstate: its mile
 * within ON_ROUTE_MILES of the miles the place covers, or CITY_ROUTE_MILES for
 * a hub placed at its city's center, the allowances that put a hub on the
 * interstate. A hub a few miles past the end of a stretch is still at its end.
 */
export function hubAtPlace<H extends Pick<Hub, "status" | "access">>(
  placed: readonly PlacedHub<H>[],
  place: Pick<RoutePlace, "span">,
  driver: Driver,
  planned = false,
): boolean {
  return placed.some((entry) => {
    const reach = entry.approximate ? Math.max(ON_ROUTE_MILES, CITY_ROUTE_MILES) : ON_ROUTE_MILES;
    return (
      !entry.excluded &&
      usableBy(entry.hub, driver, planned) &&
      entry.mile >= place.span[0] - reach &&
      entry.mile <= place.span[1] + reach
    );
  });
}

/**
 * The sentence the answer adds when the start or the end of a stretch has no
 * hub the driver may use, so a stretch within range never reads as a pass to
 * a truck without a listed charging option at its destination. Null when both
 * ends have one. The list does not establish that other hubs do not exist.
 */
export function noHubSentence(
  ends: readonly Pick<RoutePlace, "name">[],
  driver: Driver,
  filtered = false,
): string | null {
  const names = [...new Set(ends.map((end) => end.name))];
  if (names.length === 0) return null;
  const where = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  if (filtered) return `No listed hub near ${where} matches these filters.`;
  return `No listed hub near ${where} is open to ${DRIVER_OPEN_TO[driver]}.`;
}

/** The ends of a stretch, start first, with no hub the driver may use. */
export function endsWithoutHub<H extends Pick<Hub, "status" | "access">>(
  placed: readonly PlacedHub<H>[],
  from: RoutePlace,
  to: RoutePlace,
  driver: Driver,
  planned = false,
): RoutePlace[] {
  return [from, to].filter((end) => !hubAtPlace(placed, end, driver, planned));
}

/**
 * The /routes list's longest gap for any truck covers the whole interstate:
 * no hub open to any truck, or only one at an end of it. Compared in whole
 * miles, as the list shows them.
 */
export function wholeRoute(longest: number | null, miles: number): boolean {
  return longest === null || Math.round(longest) >= Math.round(miles);
}

/** The answer's label: at most eight words, whoever is driving. */
export function answerLabel(driver: Driver): string {
  return `Longest charging gap for ${DRIVER_OPEN_TO[driver]}`;
}

/**
 * Compare the displayed gap with the chosen range, without implying a driving
 * reserve or accounting for detours. Subtract only after rounding the miles.
 */
export function rangeDifference(miles: number, range: number): string {
  const difference = Math.round(miles) - range;
  if (!difference) return "At the range limit";
  return `${formatNumber(Math.abs(difference))} mi ${difference > 0 ? "beyond" : "below"} range`;
}

/** A leg's miles as the stretches table shows them: whole miles, or "Under 1" for hubs a few hundred yards apart. */
export function legMiles(miles: number): string {
  return miles < 0.5 ? "Under 1" : formatNumber(Math.round(miles));
}

/** Coverage along the interstates we track, in 30 words or fewer. */
export function routesSentence(total: number, withOpen: number, withAnyTruck: number): string {
  if (total === 0) return "No interstates are available.";
  const coverage =
    withOpen === total
      ? `all ${formatNumber(total)} interstates`
      : `${formatNumber(withOpen)} of ${formatNumber(total)} interstates`;
  if (withOpen === 0)
    return `No open hubs are listed along the ${formatNumber(total)} interstates ${SITE.name} tracks.`;
  if (withAnyTruck === withOpen) return `${SITE.name} lists hubs open to any truck along ${coverage}.`;
  const first = `${SITE.name} lists open hubs along ${coverage}.`;
  if (withAnyTruck === 0) return `${first} None is listed as open to any truck.`;
  return `${first} On ${formatNumber(withAnyTruck)} of those routes, at least one hub accepts any truck.`;
}

/** A dot on the strip: where it sits, in pixels from the start, and whether it is drawn large. */
export interface StripMarker {
  x: number;
  usable: boolean;
}

/**
 * Stacks the strip's dots so none covers another or an end tick. A dot sits
 * on the line (lane 0) unless that spot is taken, then in the first free lane
 * under it; its x never moves, so the bracket over the longest stretch still
 * meets the dots at its ends. Usable dots are placed first, so they keep the
 * line. `pitch` is the space one dot needs; `width` is the strip's, with an end
 * tick at 0 and at `width`. Past `maxLanes` a dot shares the last lane.
 * Returns each marker's lane, in the order given.
 */
export function stackMarkers(
  markers: readonly StripMarker[],
  { width, pitch, maxLanes = 8 }: { width: number; pitch: number; maxLanes?: number },
): number[] {
  const lanes: number[][] = [];
  const result = new Array<number>(markers.length).fill(0);
  const order = markers
    .map((marker, index) => ({ marker, index }))
    .sort((a, b) => Number(b.marker.usable) - Number(a.marker.usable) || a.marker.x - b.marker.x);
  for (const { marker, index } of order) {
    let lane = 0;
    for (; lane < maxLanes - 1; lane += 1) {
      const taken = lanes[lane] ?? [];
      const nearTick = lane === 0 && (marker.x < pitch / 2 || marker.x > width - pitch / 2);
      if (!nearTick && taken.every((x) => Math.abs(x - marker.x) >= pitch)) break;
    }
    (lanes[lane] ??= []).push(marker.x);
    result[index] = lane;
  }
  return result;
}

/** Count each plug type separately so a driver can tell MCS from Tesla's Megachargers. */
export function chargerLine(chargers: readonly HubChargers[]): string {
  if (!chargers.length) return "Not stated";
  const kinds = new Map<string, { count: number; partial: boolean }>();
  for (const entry of chargers) {
    const kind = entry.connector === null || entry.connector === "other" ? "chargers" : entry.connector;
    const total = kinds.get(kind) ?? { count: 0, partial: false };
    if (entry.count === null) total.partial = true;
    else total.count += entry.count;
    kinds.set(kind, total);
  }
  const line = [...kinds]
    .map(([kind, { count, partial }]) => {
      const name =
        kind === "Megacharger" && (count !== 1 || partial)
          ? "Megachargers"
          : kind === "chargers" && count === 1 && !partial
            ? "charger"
            : kind;
      if (count === 0 && partial) return `${name}, count not stated`;
      return `${partial ? "at least " : ""}${count} ${name}`;
    })
    .join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}
