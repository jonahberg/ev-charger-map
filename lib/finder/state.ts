import { FILTER_CONNECTORS, type FilterConnector } from "./types";

/** Which sites to show, by the largest vehicle the federal record says can reach them. */
export type Reach = "hd" | "trucks" | "every";
export type StatusFilter = "open" | "planned" | "all";
export type SortKey = "ports" | "power" | "nearest";

/** Stops on the minimum power slider, in kW. 0 = any power, including not reported. */
export const POWER_STOPS = [0, 150, 350, 1000] as const;
export type MinPower = (typeof POWER_STOPS)[number];

export interface Filters {
  reach: Reach;
  minKw: MinPower;
  connectors: FilterConnector[];
  status: StatusFilter;
  /** AFDC network code, or null for any network. */
  network: string | null;
  /** Two-letter state code, or null for every state. */
  state: string | null;
  /** Only sites saved in this browser. */
  saved: boolean;
}

export interface MapView {
  lng: number;
  lat: number;
  zoom: number;
}

/** Everything a shared link carries. */
export interface FinderState extends Filters {
  sort: SortKey;
  site: number | null;
  view: MapView | null;
}

export const DEFAULT_FILTERS: Filters = {
  reach: "trucks",
  minKw: 0,
  connectors: [],
  status: "all",
  network: null,
  state: null,
  saved: false,
};

export const DEFAULT_STATE: FinderState = { ...DEFAULT_FILTERS, sort: "ports", site: null, view: null };

/** `class` in the address: hd, md (the default, medium-duty or larger) or every. `reach` is read too. */
const REACH: Record<string, Reach> = {
  hd: "hd",
  md: "trucks",
  trucks: "trucks",
  every: "every",
  all: "every",
};
const STATUS: Record<string, StatusFilter> = { open: "open", planned: "planned" };
const SORT: Record<string, SortKey> = { power: "power", nearest: "nearest" };
const CONNECTOR_KEYS: Record<string, FilterConnector> = Object.fromEntries(
  FILTER_CONNECTORS.map((connector) => [connector.toLowerCase(), connector]),
);

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function parseView(value: string | null): MapView | null {
  const parts = value?.split("/").map(Number);
  if (!parts || parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
  const [zoom, lat, lng] = parts;
  if (zoom < 0 || zoom > 22 || Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  return { zoom, lat, lng };
}

/** Reads a finder state from a query string. Anything it does not understand falls back to the default. */
export function parseState(params: URLSearchParams): FinderState {
  const kw = Number(params.get("kw"));
  const site = Number(params.get("site"));
  const connectors = new Set(
    (params.get("conn") ?? "")
      .split(",")
      .map((key) => CONNECTOR_KEYS[key.trim().toLowerCase()])
      .filter(Boolean),
  );
  const state = params.get("state")?.trim().toUpperCase() ?? "";
  const network = params.get("network")?.trim() ?? "";
  return {
    reach: REACH[(params.get("class") ?? params.get("reach") ?? "").toLowerCase()] ?? DEFAULT_STATE.reach,
    minKw: (POWER_STOPS as readonly number[]).includes(kw) ? (kw as MinPower) : 0,
    connectors: FILTER_CONNECTORS.filter((connector) => connectors.has(connector)),
    status: STATUS[params.get("status") ?? ""] ?? DEFAULT_STATE.status,
    network: network ? network.slice(0, 80) : null,
    state: /^[A-Z]{2}$/.test(state) ? state : null,
    saved: params.get("saved") === "1",
    sort: SORT[params.get("sort") ?? ""] ?? DEFAULT_STATE.sort,
    site: Number.isInteger(site) && site > 0 ? site : null,
    view: parseView(params.get("map")),
  };
}

/** Writes a finder state as query parameters, leaving out defaults, in a stable order. */
export function serializeState(state: FinderState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.reach !== "trucks") params.set("class", state.reach);
  if (state.minKw) params.set("kw", String(state.minKw));
  if (state.connectors.length) {
    params.set("conn", state.connectors.map((connector) => connector.toLowerCase()).join(","));
  }
  if (state.status !== "all") params.set("status", state.status);
  if (state.network) params.set("network", state.network);
  if (state.state) params.set("state", state.state);
  if (state.saved) params.set("saved", "1");
  if (state.sort !== "ports") params.set("sort", state.sort);
  if (state.site) params.set("site", String(state.site));
  if (state.view) {
    params.set("map", `${round(state.view.zoom, 2)}/${round(state.view.lat, 4)}/${round(state.view.lng, 4)}`);
  }
  return params;
}

/** The query string for a state, with its leading "?" or empty. */
export function stateQuery(state: FinderState): string {
  const query = serializeState(state).toString().replace(/%2F/g, "/").replace(/%2C/g, ",");
  return query ? `?${query}` : "";
}

/** The filters a reader has changed from the defaults, by name. */
export function activeFilters(filters: Filters): (keyof Filters)[] {
  return (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter((key) => {
    const value = filters[key];
    const fallback = DEFAULT_FILTERS[key];
    return Array.isArray(value) ? value.length > 0 : value !== fallback;
  });
}

export function pickFilters(state: FinderState): Filters {
  const { reach, minKw, connectors, status, network, state: region, saved } = state;
  return { reach, minKw, connectors, status, network, state: region, saved };
}
