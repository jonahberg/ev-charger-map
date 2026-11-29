/**
 * The hub list as the public API and the downloads publish it: query
 * parsing, and the JSON, GeoJSON and CSV shapes. Pure; the routes are in
 * app/api/v1/hubs*. Each hub carries its federal label, computed from the
 * snapshot dated `federalAsOf`.
 */
import { STATE_NAMES } from "../data/labels";
import { STATUS_NAME, csvField, csvNumber, csvText, type StatusName } from "../data/export";
import type { VehicleClass } from "../data/types";
import type { FederalLabel, FederalLabelKind } from "./federal";
import type { FederalFacts } from "./federal-detail";
import { stationUrl } from "./federal-summary";
import { ACCESS_LABEL, CONNECTOR_LABEL } from "./labels";
import { isPlaceSlug, type NearPlace } from "./places";
import { chargerTotal, hasMegawatt, hasPullThrough, topKw } from "./stats";
import {
  HUB_ACCESS,
  HUB_STATUSES,
  type Hub,
  type HubAccess,
  type HubChargers,
  type HubStatus,
} from "./types";
import { nearMiles, sameOperator } from "./view";

// Query parameters -------------------------------------------------------------

export interface HubQuery {
  /** The statuses to keep, or "all". */
  status: HubStatus[] | "all";
  /** The access values to keep, or "all". */
  access: HubAccess[] | "all";
  /** A two-letter state code, upper case. */
  state?: string;
  /** An operator's name, matched in any case. */
  operator?: string;
  /** true keeps hubs with an MCS or Megacharger plug, false those without one. */
  megawatt?: boolean;
  /** true keeps hubs a source says have pull-through chargers or lanes, false the rest. */
  pullThrough?: boolean;
  /** A census place slug, such as "los-angeles-ca": hubs within 50 miles of it, nearest first. */
  near?: string;
}

export const HUB_QUERY_VALUES = {
  status: [...HUB_STATUSES, "all"],
  access: [...HUB_ACCESS, "all"],
} as const;

/** The other query parameters, for an error message and the docs. */
export const HUB_QUERY_PARAMS = ["status", "access", "state", "operator", "megawatt", "pull_through", "near"];

export type ParsedHubQuery = { ok: true; query: HubQuery } | { ok: false; error: string };

function pickList<T extends string>(
  params: URLSearchParams,
  name: keyof typeof HUB_QUERY_VALUES,
  allowed: readonly T[],
): T[] | "all" | { error: string } {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") return "all";
  const values = raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const unknown = values.find((value) => value !== "all" && !allowed.includes(value as T));
  if (unknown !== undefined) {
    return {
      error: `${name} must be one or more of ${[...allowed, "all"].join(", ")}, separated by commas; got "${raw.slice(0, 40)}".`,
    };
  }
  if (values.length === 0 || values.includes("all")) return "all";
  return allowed.filter((value) => values.includes(value));
}

const present = (params: URLSearchParams, name: string) => (params.get(name) ?? "").trim();

function pickBoolean(params: URLSearchParams, name: string): boolean | undefined | { error: string } {
  const raw = present(params, name).toLowerCase();
  if (raw === "") return undefined;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return { error: `${name} must be true or false; got "${raw.slice(0, 40)}".` };
}

/**
 * Reads the list's filters from a URL's query string. status and access take
 * one value or a comma-separated list; state takes a two-letter code and
 * operator a name, each in any case; megawatt and pull_through take true or
 * false; near takes a census place slug. Whether the operator and the place
 * exist is the route's to check, since it holds the list.
 */
export function parseHubQuery(params: URLSearchParams): ParsedHubQuery {
  const status = pickList(params, "status", HUB_STATUSES);
  if (typeof status === "object" && "error" in status) return { ok: false, error: status.error };
  const access = pickList(params, "access", HUB_ACCESS);
  if (typeof access === "object" && "error" in access) return { ok: false, error: access.error };
  const query: HubQuery = { status, access };

  const state = present(params, "state").toUpperCase();
  if (state) {
    if (!STATE_NAMES[state]) {
      return {
        ok: false,
        error: `state must be a two-letter state code, such as TX; got "${state.slice(0, 40)}".`,
      };
    }
    query.state = state;
  }
  const operator = present(params, "operator");
  if (operator) query.operator = operator.slice(0, 100);
  const megawatt = pickBoolean(params, "megawatt");
  if (typeof megawatt === "object") return { ok: false, error: megawatt.error };
  if (megawatt !== undefined) query.megawatt = megawatt;
  const pullThrough = pickBoolean(params, "pull_through");
  if (typeof pullThrough === "object") return { ok: false, error: pullThrough.error };
  if (pullThrough !== undefined) query.pullThrough = pullThrough;
  const near = present(params, "near").toLowerCase();
  if (near) {
    if (!isPlaceSlug(near)) {
      return {
        ok: false,
        error: `near must be a place slug, such as los-angeles-ca; got "${near.slice(0, 40)}".`,
      };
    }
    query.near = near;
  }
  return { ok: true, query };
}

/** Whether a hub passes every filter. `place` is the place `near` names, found by the route. */
export function matchesHubQuery(hub: Hub, query: HubQuery, place: NearPlace | null = null): boolean {
  if (query.status !== "all" && !query.status.includes(hub.status)) return false;
  if (query.access !== "all" && !query.access.includes(hub.access)) return false;
  if (query.state && hub.state !== query.state) return false;
  if (query.operator && !sameOperator(hub.operator, query.operator)) return false;
  if (query.megawatt !== undefined && hasMegawatt(hub) !== query.megawatt) return false;
  if (query.pullThrough !== undefined && hasPullThrough(hub) !== query.pullThrough) return false;
  if (place && nearMiles(place, pointOf(hub)) === null) return false;
  return true;
}

const pointOf = (hub: Hub) => (hub.lat !== null && hub.lng !== null ? { lat: hub.lat, lng: hub.lng } : null);

/** The hubs that pass every filter, in the list's order, or nearest first with a place. */
export function filterHubs(hubs: readonly Hub[], query: HubQuery, place: NearPlace | null = null): Hub[] {
  const kept = hubs.filter((hub) => matchesHubQuery(hub, query, place));
  if (!place) return kept;
  const miles = new Map(kept.map((hub) => [hub.slug, nearMiles(place, pointOf(hub)) ?? 0]));
  return kept
    .map((hub, order) => ({ hub, order }))
    .sort((a, b) => (miles.get(a.hub.slug) ?? 0) - (miles.get(b.hub.slug) ?? 0) || a.order - b.order)
    .map(({ hub }) => hub);
}

// One hub ------------------------------------------------------------------------

/** A federal record as the hub API shows it. */
export interface ApiFederalRecord {
  id: number;
  name: string;
  status: StatusName;
  vehicleClass: VehicleClass;
  ports: number;
  maxKw: number;
  /** Meters from the hub's point; null when the hub has no usable point. */
  meters: number | null;
  url: string;
}

export interface ApiFederal {
  kind: FederalLabelKind;
  /** "Matches", "Differs", "Says planned", "No truck mark", "Missing", "Possible match" or "Not yet checked". */
  label: string;
  /** How it differs, e.g. "Lists 24 ports"; null otherwise. */
  detail: string | null;
  /**
   * What the reviewed records say, summed; each is null when no reviewed record is in the snapshot.
   * `status`: each record's status once, joined with "; ". `expected`: the latest date a planned
   * record gives, YYYY-MM-DD. `chargers`: fast ports. `topKw`: the highest power, in kW.
   */
  status: string | null;
  expected: string | null;
  chargers: number | null;
  topKw: number | null;
  /** The reviewed records, or for a possible match the unreviewed records nearby. */
  records: ApiFederalRecord[];
}

/**
 * A hub as the API publishes it: the record in data/hubs/hubs.json, its page
 * and its federal label. `notes` are the researchers' working notes, for
 * maintainers; they stay in the file and out of every payload and page.
 */
export type ApiHub = Omit<Hub, "notes"> & { url: string; federal: ApiFederal };

/** What every hub payload says about itself. */
export interface HubPayloadMeta {
  /** The list's checked date, YYYY-MM-DD. */
  checked: string;
  /** The federal snapshot the labels come from, YYYY-MM-DD. */
  federalAsOf: string;
  /** The site's own address, with no trailing slash, for page links. */
  base: string;
}

export function hubPageUrl(base: string, slug: string): string {
  return `${base}/hubs/${slug}`;
}

export function toApiFederal(label: FederalLabel, facts: FederalFacts | null = null): ApiFederal {
  return {
    kind: label.kind,
    label: label.label,
    detail: label.detail,
    status: facts?.status ?? null,
    expected: facts?.expected ?? null,
    chargers: facts?.chargers ?? null,
    topKw: facts?.topKw ?? null,
    records: label.records.map((record) => ({
      id: record.id,
      name: record.name,
      status: STATUS_NAME[record.status],
      vehicleClass: record.vehicleClass,
      ports: record.ports,
      maxKw: record.maxKw,
      meters: record.meters,
      url: stationUrl(record.id),
    })),
  };
}

/** The record as it may be published: everything but the working notes. */
function published(hub: Hub): Omit<Hub, "notes"> {
  const copy: Partial<Hub> = { ...hub };
  delete copy.notes;
  return copy as Omit<Hub, "notes">;
}

export function toApiHub(
  hub: Hub,
  label: FederalLabel,
  base: string,
  facts: FederalFacts | null = null,
): ApiHub {
  return { ...published(hub), url: hubPageUrl(base, hub.slug), federal: toApiFederal(label, facts) };
}

/** What each hub's reviewed records say, summed, keyed by slug (see `federalFactsBySlug`). */
export type FactsBySlug = Record<string, FederalFacts>;

const factsFor = (facts: FactsBySlug, hub: Hub) => facts[hub.slug] ?? null;

/** The label a hub gets when none was computed for it. */
export const UNLABELED: FederalLabel = {
  kind: "not-checked",
  label: "Not yet checked",
  detail: null,
  records: [],
  federalPorts: null,
};

export const labelFor = (labels: Record<string, FederalLabel>, hub: Hub) => labels[hub.slug] ?? UNLABELED;

/** `{ checked, federalAsOf, query, count, hubs }`. */
export function hubsJson(
  hubs: readonly Hub[],
  labels: Record<string, FederalLabel>,
  meta: HubPayloadMeta,
  query: HubQuery,
  facts: FactsBySlug = {},
): string {
  return JSON.stringify({
    checked: meta.checked,
    federalAsOf: meta.federalAsOf,
    query,
    count: hubs.length,
    hubs: hubs.map((hub) => toApiHub(hub, labelFor(labels, hub), meta.base, factsFor(facts, hub))),
  });
}

// GeoJSON ----------------------------------------------------------------------------

export interface HubFeature {
  type: "Feature";
  id: string;
  /** Null for a hub with no point yet: RFC 7946 calls it an unlocated feature. */
  geometry: { type: "Point"; coordinates: [number, number] } | null;
  properties: Omit<ApiHub, "lat" | "lng">;
}

/** One hub as a GeoJSON Feature: longitude first, no lat or lng in its properties. */
export function hubFeature(
  hub: Hub,
  label: FederalLabel,
  base: string,
  facts: FederalFacts | null = null,
): HubFeature {
  const { lat, lng, ...properties } = toApiHub(hub, label, base, facts);
  return {
    type: "Feature",
    id: hub.slug,
    geometry: lat !== null && lng !== null ? { type: "Point", coordinates: [lng, lat] } : null,
    properties,
  };
}

export function hubsGeoJson(
  hubs: readonly Hub[],
  labels: Record<string, FederalLabel>,
  meta: HubPayloadMeta,
  query: HubQuery,
  facts: FactsBySlug = {},
): string {
  return JSON.stringify({
    type: "FeatureCollection",
    checked: meta.checked,
    federalAsOf: meta.federalAsOf,
    query,
    count: hubs.length,
    features: hubs.map((hub) => hubFeature(hub, labelFor(labels, hub), meta.base, factsFor(facts, hub))),
  });
}

// CSV -------------------------------------------------------------------------------------

/** "CCS 360 kW x 47; MCS 1200 kW x 3". A missing count or plug is said in words. */
export function chargersText(chargers: readonly HubChargers[]): string {
  return chargers
    .map((entry) => {
      const plug = entry.connector ? CONNECTOR_LABEL[entry.connector] : "Plug not stated";
      const power = entry.kw === null ? "" : ` ${entry.kw} kW`;
      return entry.count === null ? `${plug}${power}, count not stated` : `${plug}${power} x ${entry.count}`;
    })
    .join("; ");
}

/** A count of pull-through chargers or lanes, "yes" or "no" when a source says so without a count. */
export function pullThroughText(value: Hub["pullThrough"]): string | null {
  if (value === null) return null;
  if (typeof value === "number") return String(value);
  return value ? "yes" : "no";
}

interface CsvRow {
  hub: Hub;
  label: FederalLabel;
  meta: HubPayloadMeta;
  /** What its reviewed federal records say, summed; null when none is in the snapshot. */
  facts: FederalFacts | null;
}

type CsvValue =
  | { type: "text"; value: string | null }
  | { type: "number"; value: number | null }
  | { type: "boolean"; value: boolean | null };

export interface HubCsvColumn {
  name: string;
  /** What the column holds, in a sentence, for the download page. */
  meaning: string;
  cell: (row: CsvRow) => CsvValue;
}

const text = (value: string | null): CsvValue => ({ type: "text", value });
const number = (value: number | null): CsvValue => ({ type: "number", value });
const first = (hub: Hub) => hub.sources[0] ?? null;

/** Column order is part of the API: add new columns at the end only. */
export const HUB_CSV_COLUMNS: readonly HubCsvColumn[] = [
  {
    name: "slug",
    meaning: "The hub's id on this site, also its page address.",
    cell: ({ hub }) => text(hub.slug),
  },
  {
    name: "name",
    meaning: "The hub's name on this site.",
    cell: ({ hub }) => text(hub.name),
  },
  { name: "operator", meaning: "The company that runs the chargers.", cell: ({ hub }) => text(hub.operator) },
  {
    name: "host",
    meaning: "The business whose land it is on, such as a truck stop, when that is not the operator.",
    cell: ({ hub }) => text(hub.host),
  },
  { name: "status", meaning: "open, building or announced.", cell: ({ hub }) => text(hub.status) },
  {
    name: "opened",
    meaning: "When it opened, as precise as the source: YYYY-MM-DD, YYYY-MM or YYYY.",
    cell: ({ hub }) => text(hub.opened),
  },
  {
    name: "expected",
    meaning: "When the operator expects it to open, in its own words.",
    cell: ({ hub }) => text(hub.expected),
  },
  {
    name: "access",
    meaning: `any-truck, reservation, account, maker-network (${ACCESS_LABEL["maker-network"]}) or unknown.`,
    cell: ({ hub }) => text(hub.access),
  },
  {
    name: "access_note",
    meaning: "The source's own words on access, when the category needs them.",
    cell: ({ hub }) => text(hub.accessNote),
  },
  {
    name: "street",
    meaning: "The street address, when a source gives one.",
    cell: ({ hub }) => text(hub.street),
  },
  { name: "city", meaning: "The city.", cell: ({ hub }) => text(hub.city) },
  { name: "state", meaning: "The two-letter state code.", cell: ({ hub }) => text(hub.state) },
  { name: "lat", meaning: "Latitude in decimal degrees.", cell: ({ hub }) => number(hub.lat) },
  { name: "lng", meaning: "Longitude in decimal degrees.", cell: ({ hub }) => number(hub.lng) },
  {
    name: "coords_from",
    meaning: "Where the point came from: operator, geocoder, federal or city (the city's center).",
    cell: ({ hub }) => text(hub.coordsFrom),
  },
  {
    name: "chargers",
    meaning: "Each kind of charger: plug, rated power and count, as the sources give them.",
    cell: ({ hub }) => text(chargersText(hub.chargers) || null),
  },
  {
    name: "charger_count",
    meaning: "The number of chargers, when the sources give a count for every kind.",
    cell: ({ hub }) => {
      const total = chargerTotal(hub);
      return number(total.stated && !total.partial ? total.total : null);
    },
  },
  {
    name: "megawatt",
    meaning: "true when it has an MCS or Megacharger plug.",
    cell: ({ hub }) => ({ type: "boolean", value: hasMegawatt(hub) }),
  },
  {
    name: "top_kw",
    meaning: "The highest rated power of any charger, in kW.",
    cell: ({ hub }) => number(topKw(hub)),
  },
  {
    name: "pull_through",
    meaning: "Pull-through chargers or lanes: a count, or yes or no when a source gives none.",
    cell: ({ hub }) => text(pullThroughText(hub.pullThrough)),
  },
  {
    name: "trailer_note",
    meaning: "What a source says about room for a trailer.",
    cell: ({ hub }) => text(hub.trailerNote),
  },
  {
    name: "confidence",
    meaning:
      "confirmed when the operator’s or host’s own page or release supports the hub’s status, or reported when its status rests on others’ reports.",
    cell: ({ hub }) => text(hub.confidence),
  },
  { name: "checked", meaning: "The date the record was last checked.", cell: ({ hub }) => text(hub.checked) },
  {
    name: "source_url",
    meaning: "The first source's address.",
    cell: ({ hub }) => text(first(hub)?.url ?? null),
  },
  {
    name: "source_publisher",
    meaning: "Who published the first source.",
    cell: ({ hub }) => text(first(hub)?.publisher ?? null),
  },
  {
    name: "source_read",
    meaning: "The date the first source was read.",
    cell: ({ hub }) => text(first(hub)?.read ?? null),
  },
  {
    name: "source_count",
    meaning: "How many sources the record has; the JSON lists them all.",
    cell: ({ hub }) => number(hub.sources.length),
  },
  {
    name: "federal_ids",
    meaning: "Federal station ids a reviewer matched to the hub, separated by semicolons.",
    cell: ({ hub }) => text(hub.federalIds.join("; ") || null),
  },
  {
    name: "federal_label",
    meaning:
      "What federal records say: Matches, Differs, Says planned, No truck mark, Missing, Possible match or Not yet checked.",
    cell: ({ label }) => text(label.label),
  },
  {
    name: "federal_detail",
    meaning: "How the federal record differs, such as Lists 24 ports.",
    cell: ({ label }) => text(label.detail),
  },
  {
    name: "federal_as_of",
    meaning: "The date of the federal snapshot the label comes from.",
    cell: ({ meta }) => text(meta.federalAsOf),
  },
  {
    name: "page_url",
    meaning: "The hub's page on this site.",
    cell: ({ hub, meta }) => text(hubPageUrl(meta.base, hub.slug)),
  },
  {
    name: "federal_status",
    meaning:
      "What the reviewed federal records give as status: open, planned or temporarily_unavailable, separated by semicolons.",
    cell: ({ facts }) => text(facts?.status ?? null),
  },
  {
    name: "federal_expected",
    meaning:
      "When a planned federal record expects the site to open, YYYY-MM-DD: the record's date, not the operator's.",
    cell: ({ facts }) => text(facts?.expected ?? null),
  },
  {
    name: "federal_chargers",
    meaning: "The fast-charging ports the reviewed federal records list, added up.",
    cell: ({ facts }) => number(facts?.chargers ?? null),
  },
  {
    name: "federal_top_kw",
    meaning: "The highest power the reviewed federal records give, in kW.",
    cell: ({ facts }) => number(facts?.topKw ?? null),
  },
];

export const HUB_CSV_HEADER: readonly string[] = HUB_CSV_COLUMNS.map((column) => column.name);

function cell(value: CsvValue): string {
  if (value.type === "number") return csvNumber(value.value);
  if (value.type === "boolean") return csvField(value.value);
  return csvText(value.value);
}

export function hubCsvRow(
  hub: Hub,
  label: FederalLabel,
  meta: HubPayloadMeta,
  facts: FederalFacts | null = null,
): string {
  return HUB_CSV_COLUMNS.map((column) => cell(column.cell({ hub, label, meta, facts }))).join(",");
}

/**
 * The whole CSV: a byte-order mark so spreadsheet programs read it as UTF-8,
 * the header, then one row per hub, CRLF line endings. Text cells that would
 * open as a formula get a leading single quote (see csvText).
 */
export function hubsCsv(
  hubs: readonly Hub[],
  labels: Record<string, FederalLabel>,
  meta: HubPayloadMeta,
  facts: FactsBySlug = {},
): string {
  const lines = [
    HUB_CSV_HEADER.join(","),
    ...hubs.map((hub) => hubCsvRow(hub, labelFor(labels, hub), meta, factsFor(facts, hub))),
  ];
  return `﻿${lines.join("\r\n")}\r\n`;
}
