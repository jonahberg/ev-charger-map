/**
 * The hub list's shape. `data/hubs/hubs.json` holds `HubList`, written by
 * `scripts/build-hubs.ts` from the research files in `data/hubs/research/`.
 * Every fact on a hub comes from one of its `sources`.
 */

/** open, being built, or announced with a named location. */
export type HubStatus = "open" | "building" | "announced";

/**
 * Who may charge there: any truck, by reservation, with an account, or on one
 * truck maker's network (Tesla Semi only). "unknown" when no source says.
 */
export type HubAccess = "any-truck" | "reservation" | "account" | "maker-network" | "unknown";

export type HubConnector = "CCS" | "MCS" | "Megacharger" | "NACS" | "CHAdeMO" | "other";

export type HubSourceKind =
  "operator-page" | "operator-release" | "host-release" | "government" | "utility" | "press";

/**
 * Where a hub's point came from: its operator's own page, the U.S. Census
 * Bureau geocoder run on its street address, a reviewed federal record, or
 * the center of its city (approximate).
 */
export type HubCoordsFrom = "operator" | "geocoder" | "federal" | "city";

export interface HubSource {
  url: string;
  publisher: string;
  kind: HubSourceKind;
  /** When the source was published, YYYY-MM-DD, or null when it does not say. */
  published: string | null;
  /** When it was read, YYYY-MM-DD. */
  read: string;
  /** Which facts on the record it supports, in a few words. */
  supports: string;
  /** The words from the source that support them. */
  quote: string;
}

/**
 * One kind of charger at a hub: so many plugs of one connector at one power.
 * Each field is null where the source does not say. An empty `chargers` list
 * means no source states any.
 */
export interface HubChargers {
  count: number | null;
  connector: HubConnector | null;
  /** Rated power in kW. */
  kw: number | null;
}

export interface Hub {
  /** Stable, from operator + name + city, lower-case, hyphens. See `hubSlug`. */
  slug: string;
  name: string;
  operator: string;
  /** The business whose land the hub is on, when it is not the operator (a truck stop, a port). */
  host: string | null;
  street: string | null;
  city: string;
  /** Two-letter state code. */
  state: string;
  lat: number | null;
  lng: number | null;
  coordsFrom: HubCoordsFrom | null;
  status: HubStatus;
  /** YYYY-MM-DD, YYYY-MM or YYYY, as precise as the source. */
  opened: string | null;
  /** When the operator expects it to open, in its own words: a date, "Q1 2027", "early 2027". */
  expected: string | null;
  access: HubAccess;
  /** The source's own words on access when the category needs them. */
  accessNote: string | null;
  chargers: HubChargers[];
  /** A count of pull-through chargers or lanes, true when stated without a count, false when stated as none. */
  pullThrough: number | boolean | null;
  trailerNote: string | null;
  sources: HubSource[];
  /** reported: no current operator or host page confirms it; always so when every source is press. */
  confidence: "confirmed" | "reported";
  /** AFDC station ids a reviewer matched to this hub. */
  federalIds: number[];
  /** A reviewer looked for this hub in the federal data. */
  federalReviewed: boolean;
  /** The date the record was last checked, YYYY-MM-DD: the latest `read` among its sources. */
  checked: string;
  notes: string | null;
}

export interface HubList {
  /** When the list was built, an ISO timestamp. */
  generated: string;
  /** Sorted by state, city, name. */
  hubs: Hub[];
}

export const HUB_STATUSES: readonly HubStatus[] = ["open", "building", "announced"];
export const HUB_ACCESS: readonly HubAccess[] = [
  "any-truck",
  "reservation",
  "account",
  "maker-network",
  "unknown",
];
export const HUB_CONNECTORS: readonly HubConnector[] = [
  "CCS",
  "MCS",
  "Megacharger",
  "NACS",
  "CHAdeMO",
  "other",
];
export const HUB_SOURCE_KINDS: readonly HubSourceKind[] = [
  "operator-page",
  "operator-release",
  "host-release",
  "government",
  "utility",
  "press",
];
export const HUB_COORDS_FROM: readonly HubCoordsFrom[] = ["operator", "geocoder", "federal", "city"];
