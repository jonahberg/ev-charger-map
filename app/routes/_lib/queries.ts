import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { findRoute, INTERSTATES } from "@/lib/corridors/data";
import type { PlaceRef, RouteData } from "@/lib/corridors/types";
import { DATASET_TAG } from "@/lib/data/queries";
import { offeredChargers, topPowerWords } from "@/lib/hubs/chargers";
import { federalFallback, type FederalFacts } from "@/lib/hubs/federal-detail";
import { teslaOnlyLine } from "@/lib/hubs/filter";
import { federalAsOf, getCheckedDate, getFederalRecords, getHubs, HUBS_TAG } from "@/lib/hubs/queries";
import {
  chargerLine,
  chargersFor,
  checkStretch,
  DRIVERS,
  placeHubs,
  routePlaces,
  routesSentence,
  type Driver,
  type PlacedHub,
  type RoutePlace,
} from "@/lib/hubs/routes";
import { noTrailers } from "@/lib/hubs/stats";
import type { Hub } from "@/lib/hubs/types";
import { absoluteUrl } from "@/lib/site";

/** What the route page's client needs about one hub: no geometry, no sources. */
export interface RouteHub {
  slug: string;
  /** The hub's name, e.g. "WattEV Vernon". */
  name: string;
  city: string;
  state: string;
  status: Hub["status"];
  access: Hub["access"];
  /** Its operator says trailers are not permitted. */
  noTrailers: boolean;
  confidence: Hub["confidence"];
  /** The chargers its access applies to, "54 CCS, 6 megawatt". */
  chargers: string;
  /**
   * For a hub not open yet whose sources state no chargers, what its reviewed federal record lists:
   * "108 CCS at 240 kW", shown marked as the record's, as the front page does (see federalFallback).
   */
  federalChargers: string | null;
  /** "2 megawatt chargers for Tesla Semi only": chargers narrower than its access, or null. */
  teslaOnly: string | null;
  /**
   * The top power for the chargers each driver may use there, by the list's rule (`topPowerWords`):
   * "1.2 MW" when every kind states its power, "72 at 400 kW" when only some do; null when none
   * states one. A Tesla Semi may use its Megachargers too.
   */
  power: Record<Driver, { words: string; complete: boolean } | null>;
  /**
   * For a hub not open yet, when it is expected: the operator's words, or else the date its reviewed
   * planned federal record gives, with `federal` set so the page marks it as the record's. Null for an
   * open hub, or when neither gives one.
   */
  expected: { text: string; federal: boolean } | null;
}

export interface RouteCheckData {
  id: string;
  url: string;
  checked: string;
  /** "I-10", or "I-84 (Oregon to Utah)" where two interstates share a number. */
  name: string;
  places: RoutePlace[];
  hubs: PlacedHub<RouteHub>[];
}

export function routeName(route: Pick<RouteData, "name" | "qualifier">): string {
  return route.qualifier ? `${route.name} (${route.qualifier})` : route.name;
}

function toRouteHub(hub: Hub, facts: FederalFacts | undefined, checked: string): RouteHub {
  const record = federalFallback(hub, facts, checked);
  return {
    slug: hub.slug,
    name: hub.name,
    city: hub.city,
    state: hub.state,
    status: hub.status,
    access: hub.access,
    noTrailers: noTrailers(hub),
    confidence: hub.confidence,
    chargers: chargerLine(offeredChargers(hub)),
    federalChargers: record.chargers,
    teslaOnly: teslaOnlyLine(hub),
    power: Object.fromEntries(
      DRIVERS.map((driver) => [driver, topPowerWords(chargersFor(hub, driver))]),
    ) as RouteHub["power"],
    expected:
      hub.status === "open"
        ? null
        : hub.expected
          ? { text: hub.expected, federal: false }
          : record.expected
            ? { text: record.expected, federal: true }
            : null,
  };
}

/** One interstate's stops and the hubs within reach of it, placed by mile. */
export async function getRouteCheckData(id: string): Promise<RouteCheckData | null> {
  "use cache";
  cacheLife("hours");
  // The expected dates can come from the federal snapshot, so the daily refresh moves this too.
  cacheTag(HUBS_TAG, DATASET_TAG);
  const route = findRoute(id);
  if (!route) return null;
  const [hubs, federal, checked] = await Promise.all([getHubs(), getFederalRecords(), getCheckedDate()]);
  const asOf = await federalAsOf(checked, federal.date);
  const placed = placeHubs(route, hubs);
  const towns = placed.map((entry) => ({ name: entry.hub.city, state: entry.hub.state, mile: entry.mile }));
  return {
    id: route.id,
    url: absoluteUrl(`/routes/${route.id}`),
    checked,
    name: routeName(route),
    places: routePlaces(route, towns),
    hubs: placed.map((entry) => ({
      ...entry,
      hub: toRouteHub(entry.hub, federal.facts[entry.hub.slug], asOf),
    })),
  };
}

export interface RouteRow {
  id: string;
  name: string;
  qualifier: string | null;
  from: PlaceRef;
  to: PlaceRef;
  miles: number;
  /** Open hubs within reach of the interstate, of any access. */
  open: { total: number; reported: number };
  /** Every hub within reach, open, being built or announced. */
  all: number;
  /** End to end, the longest stretch with no hub open to any truck; null when there is none at all. */
  longestAnyTruck: number | null;
  /** Mile positions of every open hub, in travel order. */
  dots: { mile: number; anyTruck: boolean }[];
  approximate: boolean;
}

export interface RoutesPage {
  /** The opening: how many interstates pass an open hub, and one open to any truck. */
  sentence: string;
  rows: RouteRow[];
}

/** Every interstate in the freight network file, those with open hubs first, and the sentence that opens the page. */
export async function getRoutesPage(): Promise<RoutesPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  const rows = await getRouteRows();
  const sentence = routesSentence(
    rows.length,
    rows.filter((row) => row.open.total > 0).length,
    rows.filter((row) => row.longestAnyTruck !== null).length,
  );
  return { sentence, rows };
}

/** Every interstate in the freight network file, those with open hubs first. */
async function getRouteRows(): Promise<RouteRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  const hubs = await getHubs();
  const rows = INTERSTATES.routes.map((route, index) => {
    const placed = placeHubs(route, hubs);
    const open = placed.filter((entry) => entry.hub.status === "open");
    const check = checkStretch(placed, 0, route.miles, Infinity, "any");
    const row: RouteRow = {
      id: route.id,
      name: route.name,
      qualifier: route.qualifier,
      from: route.from,
      to: route.to,
      miles: route.miles,
      open: {
        total: open.length,
        reported: open.filter((entry) => entry.hub.confidence === "reported").length,
      },
      all: placed.length,
      longestAnyTruck: check.usable ? check.longest.miles : null,
      dots: open.map((entry) => ({ mile: entry.mile, anyTruck: entry.hub.access === "any-truck" })),
      approximate: check.approximate,
    };
    return { row, index };
  });
  return rows
    .sort((a, b) => b.row.open.total - a.row.open.total || b.row.all - a.row.all || a.index - b.index)
    .map(({ row }) => row);
}
