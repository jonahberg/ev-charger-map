/**
 * Pure pieces of the public data API: query parsing, filtering, and the JSON,
 * CSV and GeoJSON serializers. Serializers yield text in chunks so a route can
 * stream a large payload instead of building one big string.
 */
import type { Connector, PortGroup, Station, Status, VehicleClass } from "./types";

export const SOURCE = "U.S. Department of Energy, Alternative Fuels Data Center";

export type StatusName = "open" | "planned" | "temporarily_unavailable";

export const STATUS_NAME: Record<Status, StatusName> = {
  E: "open",
  P: "planned",
  T: "temporarily_unavailable",
};

// Query parameters ---------------------------------------------------------

export type ClassFilter = "hd" | "truck" | "all";
export type StatusFilter = "open" | "planned" | "all";
export type AccessFilter = "public" | "private" | "all";

export interface SiteQuery {
  /** hd = heavy-duty only; truck = medium- or heavy-duty; all = every DC fast site. */
  class: ClassFilter;
  /** Two-letter state code, or null for every state. */
  state: string | null;
  status: StatusFilter;
  access: AccessFilter;
}

export const DEFAULT_QUERY: SiteQuery = { class: "truck", state: null, status: "all", access: "public" };

export const QUERY_VALUES = {
  class: ["hd", "truck", "all"],
  status: ["open", "planned", "all"],
  access: ["public", "private", "all"],
} as const;

export type ParsedQuery = { ok: true; query: SiteQuery } | { ok: false; error: string };

function pick<T extends string>(
  params: URLSearchParams,
  name: keyof typeof QUERY_VALUES,
  allowed: readonly T[],
  fallback: T,
): T | { error: string } {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") return fallback;
  const value = raw.trim().toLowerCase() as T;
  if (allowed.includes(value)) return value;
  return { error: `${name} must be one of ${allowed.join(", ")}; got "${raw.slice(0, 40)}".` };
}

/** Reads class, state, status and access from a URL's query string. Unknown parameters are ignored. */
export function parseSiteQuery(params: URLSearchParams): ParsedQuery {
  const vehicle = pick(params, "class", QUERY_VALUES.class, DEFAULT_QUERY.class);
  if (typeof vehicle === "object") return { ok: false, ...vehicle };
  const status = pick(params, "status", QUERY_VALUES.status, DEFAULT_QUERY.status);
  if (typeof status === "object") return { ok: false, ...status };
  const access = pick(params, "access", QUERY_VALUES.access, DEFAULT_QUERY.access);
  if (typeof access === "object") return { ok: false, ...access };

  const rawState = params.get("state")?.trim();
  let state: string | null = null;
  if (rawState) {
    state = rawState.toUpperCase();
    if (!/^[A-Z]{2}$/.test(state)) {
      return { ok: false, error: `state must be a two-letter code such as CA; got "${rawState.slice(0, 40)}".` };
    }
  }
  return { ok: true, query: { class: vehicle, state, status, access } };
}

const STATUS_CODE: Record<Exclude<StatusFilter, "all">, Status> = { open: "E", planned: "P" };

export function matchesQuery(station: Station, query: SiteQuery): boolean {
  if (query.class === "hd" && station.vehicleClass !== "HD") return false;
  if (query.class === "truck" && station.vehicleClass !== "HD" && station.vehicleClass !== "MD") return false;
  if (query.state && station.state !== query.state) return false;
  if (query.status !== "all" && station.status !== STATUS_CODE[query.status]) return false;
  if (query.access !== "all" && station.access !== query.access) return false;
  return true;
}

export function filterSites(stations: readonly Station[], query: SiteQuery): Station[] {
  return stations.filter((station) => matchesQuery(station, query));
}

// One site -------------------------------------------------------------------

/** A site as the API publishes it. Field meanings are in lib/data/README.md. */
export interface ApiSite {
  id: number;
  name: string;
  street: string | null;
  city: string;
  state: string;
  zip: string | null;
  lat: number;
  lng: number;
  network: string | null;
  status: StatusName;
  access: "public" | "private";
  vehicleClass: VehicleClass;
  maxKw: number;
  ports: number;
  connectors: Connector[];
  portGroups: PortGroup[];
  facility: string | null;
  owner: string | null;
  hours: string | null;
  pricing: string | null;
  phone: string | null;
  opened: string | null;
  expected: string | null;
  confirmed: string | null;
  updated: string | null;
  funding: string[];
  restricted: boolean | null;
}

export function toApiSite(station: Station): ApiSite {
  return {
    id: station.id,
    name: station.name,
    street: station.street,
    city: station.city,
    state: station.state,
    zip: station.zip,
    lat: station.lat,
    lng: station.lng,
    network: station.network,
    status: STATUS_NAME[station.status],
    access: station.access,
    vehicleClass: station.vehicleClass,
    maxKw: station.maxKw,
    ports: station.ports,
    connectors: station.connectors,
    portGroups: station.portGroups,
    facility: station.facility,
    owner: station.owner,
    hours: station.hours,
    pricing: station.pricing,
    phone: station.phone,
    opened: station.opened,
    expected: station.expected,
    confirmed: station.confirmed,
    updated: station.updated,
    funding: station.funding,
    restricted: station.restricted,
  };
}

/** What every payload says about itself. */
export interface PayloadMeta {
  /** Snapshot date, YYYY-MM-DD. */
  asOf: string;
  source: string;
}

// Chunked JSON -----------------------------------------------------------------

/**
 * Yields `{...envelope, [listKey]: [items]}` as JSON text, a batch of items per
 * chunk. The joined chunks are exactly one JSON document.
 */
export function* jsonEnvelopeChunks<T>(
  envelope: Record<string, unknown>,
  listKey: string,
  items: Iterable<T>,
  serialize: (item: T) => string = (item) => JSON.stringify(item),
  batchSize = 250,
): Generator<string> {
  const head = JSON.stringify(envelope);
  yield `${head.slice(0, -1)}${head.length > 2 ? "," : ""}${JSON.stringify(listKey)}:[`;
  let batch: string[] = [];
  let first = true;
  for (const item of items) {
    batch.push(serialize(item));
    if (batch.length >= batchSize) {
      yield (first ? "" : ",") + batch.join(",");
      first = false;
      batch = [];
    }
  }
  if (batch.length) yield (first ? "" : ",") + batch.join(",");
  yield "]}";
}

export function* sitesJsonChunks(stations: readonly Station[], meta: PayloadMeta, query: SiteQuery) {
  yield* jsonEnvelopeChunks({ ...meta, query, count: stations.length }, "sites", stations, (station) =>
    JSON.stringify(toApiSite(station)),
  );
}

// GeoJSON ------------------------------------------------------------------------

export interface SiteFeature {
  type: "Feature";
  id: number;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Omit<ApiSite, "lat" | "lng">;
}

/** One site as a GeoJSON Feature (RFC 7946): longitude first, no lat/lng in properties. */
export function siteFeature(station: Station): SiteFeature {
  const { lat, lng, ...properties } = toApiSite(station);
  return { type: "Feature", id: station.id, geometry: { type: "Point", coordinates: [lng, lat] }, properties };
}

export function* sitesGeoJsonChunks(stations: readonly Station[], meta: PayloadMeta, query: SiteQuery) {
  yield* jsonEnvelopeChunks(
    { type: "FeatureCollection", ...meta, query, count: stations.length },
    "features",
    stations,
    (station) => JSON.stringify(siteFeature(station)),
  );
}

// CSV ------------------------------------------------------------------------------

/** RFC 4180 field: quoted when it holds a comma, quote, or line break; quotes doubled. Null is empty. */
export function csvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Characters that make a spreadsheet read a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * A text cell. Station operators fill in names, addresses, hours and pricing,
 * so a value that would open as a spreadsheet formula gets a leading single
 * quote before the usual quoting.
 */
export function csvText(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  return csvField(FORMULA_START.test(value) ? `'${value}` : value);
}

/** A numeric cell, written as a plain number (negative longitudes stay numbers). */
export function csvNumber(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? "" : String(value);
}

/** "CCS 360 kW x 12; NACS 250 kW x 8". A power of 0 means AFDC did not report it. */
export function portGroupsText(groups: readonly PortGroup[]): string {
  return groups
    .map((group) => `${group.connector} ${group.kw > 0 ? `${group.kw} kW` : "power not reported"} x ${group.count}`)
    .join("; ");
}

type CsvColumn =
  | { name: string; type: "number"; value: (site: ApiSite) => number }
  | { name: string; type: "boolean"; value: (site: ApiSite) => boolean | null }
  | { name: string; type: "text"; value: (site: ApiSite, meta: PayloadMeta) => string | null };

const textColumn = (name: string, value: (site: ApiSite, meta: PayloadMeta) => string | null): CsvColumn => ({
  name,
  type: "text",
  value,
});
const numberColumn = (name: string, value: (site: ApiSite) => number): CsvColumn => ({ name, type: "number", value });

/** Each column knows its type, so only text is guarded against formulas. Add new columns at the end only. */
const COLUMNS: readonly CsvColumn[] = [
  numberColumn("id", (site) => site.id),
  textColumn("name", (site) => site.name),
  textColumn("street", (site) => site.street),
  textColumn("city", (site) => site.city),
  textColumn("state", (site) => site.state),
  textColumn("zip", (site) => site.zip),
  numberColumn("lat", (site) => site.lat),
  numberColumn("lng", (site) => site.lng),
  textColumn("network", (site) => site.network),
  textColumn("status", (site) => site.status),
  textColumn("access", (site) => site.access),
  textColumn("vehicle_class", (site) => site.vehicleClass),
  numberColumn("max_kw", (site) => site.maxKw),
  numberColumn("ports", (site) => site.ports),
  textColumn("connectors", (site) => site.connectors.join("; ")),
  textColumn("port_groups", (site) => portGroupsText(site.portGroups)),
  textColumn("facility", (site) => site.facility),
  textColumn("owner", (site) => site.owner),
  textColumn("hours", (site) => site.hours),
  textColumn("pricing", (site) => site.pricing),
  textColumn("phone", (site) => site.phone),
  textColumn("opened", (site) => site.opened),
  textColumn("expected", (site) => site.expected),
  textColumn("confirmed", (site) => site.confirmed),
  textColumn("updated", (site) => site.updated),
  textColumn("funding", (site) => site.funding.join("; ")),
  { name: "restricted", type: "boolean", value: (site) => site.restricted },
  textColumn("as_of", (_site, meta) => meta.asOf),
  textColumn("source", (_site, meta) => meta.source),
];

/** Column order is part of the API. */
export const CSV_COLUMNS: readonly string[] = COLUMNS.map((column) => column.name);

export function siteCsvRow(station: Station, meta: PayloadMeta): string {
  const site = toApiSite(station);
  return COLUMNS.map((column) => {
    if (column.type === "number") return csvNumber(column.value(site));
    if (column.type === "boolean") return csvField(column.value(site));
    return csvText(column.value(site, meta));
  }).join(",");
}

/** Header row, then one row per site, CRLF line endings, a batch of rows per chunk. */
export function* sitesCsvChunks(stations: readonly Station[], meta: PayloadMeta, batchSize = 250) {
  yield `${CSV_COLUMNS.join(",")}\r\n`;
  for (let start = 0; start < stations.length; start += batchSize) {
    yield stations
      .slice(start, start + batchSize)
      .map((station) => `${siteCsvRow(station, meta)}\r\n`)
      .join("");
  }
}

// Streaming ---------------------------------------------------------------------------

/** Turns text chunks into a byte stream that is pulled as the client reads. */
export function textStream(chunks: Iterable<string>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const iterator = chunks[Symbol.iterator]();
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = iterator.next();
      if (next.done) controller.close();
      else controller.enqueue(encoder.encode(next.value));
    },
    cancel() {
      iterator.return?.();
    },
  });
}
