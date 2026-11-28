import type { Connector, Station, Status } from "@/lib/data/types";
import { FILTER_CONNECTORS, type FinderSite } from "./types";

/**
 * The public fast-charging sites whose record is marked light-duty only or does
 * not report a vehicle class, packed as parallel arrays so the browser can draw
 * them as context without downloading full records. Ids are sorted and stored
 * as differences; coordinates are integers of 1/10,000 degree (about 11 m).
 */
export interface ContextPayload {
  /** Snapshot date, YYYY-MM-DD. */
  date: string;
  count: number;
  /** AFDC network codes; "" means not reported. */
  networks: string[];
  states: string[];
  id: number[];
  lng: number[];
  lat: number[];
  kw: number[];
  ports: number[];
  /** Bits 0-1: status (0 open, 1 planned, 2 temporarily unavailable). Bit 2: light-duty only. Bits 3-6: MCS, CCS, NACS, CHAdeMO. */
  flags: number[];
  network: number[];
  state: number[];
}

/** Names and cities for the same sites, in the same order. Loaded separately, after the dots are drawn. */
export interface ContextNamesPayload {
  date: string;
  count: number;
  name: string[];
  city: string[];
}

const STATUS_CODES: Status[] = ["E", "P", "T"];
const SCALE = 1e4;

/** Public sites that are not marked for medium- or heavy-duty trucks, sorted by id. */
export function contextStations(stations: readonly Station[]): Station[] {
  return stations
    .filter(
      (station) =>
        station.access === "public" && station.vehicleClass !== "HD" && station.vehicleClass !== "MD",
    )
    .sort((a, b) => a.id - b.id);
}

export function encodeContext(date: string, stations: readonly Station[]): ContextPayload {
  const networks = [...new Set(stations.map((station) => station.network ?? ""))].sort();
  const states = [...new Set(stations.map((station) => station.state))].sort();
  const networkIndex = new Map(networks.map((code, index) => [code, index]));
  const stateIndex = new Map(states.map((code, index) => [code, index]));
  const payload: ContextPayload = {
    date,
    count: stations.length,
    networks,
    states,
    id: [],
    lng: [],
    lat: [],
    kw: [],
    ports: [],
    flags: [],
    network: [],
    state: [],
  };
  let previous = 0;
  for (const station of stations) {
    payload.id.push(station.id - previous);
    previous = station.id;
    payload.lng.push(Math.round(station.lng * SCALE));
    payload.lat.push(Math.round(station.lat * SCALE));
    payload.kw.push(station.maxKw);
    payload.ports.push(station.ports);
    let flags = STATUS_CODES.indexOf(station.status);
    if (station.vehicleClass === "LD") flags |= 4;
    FILTER_CONNECTORS.forEach((connector, bit) => {
      if (station.connectors.includes(connector)) flags |= 8 << bit;
    });
    payload.flags.push(flags);
    payload.network.push(networkIndex.get(station.network ?? "")!);
    payload.state.push(stateIndex.get(station.state)!);
  }
  return payload;
}

export function encodeContextNames(date: string, stations: readonly Station[]): ContextNamesPayload {
  return {
    date,
    count: stations.length,
    name: stations.map((station) => station.name),
    city: stations.map((station) => station.city),
  };
}

export function decodeContext(payload: ContextPayload): FinderSite[] {
  const sites: FinderSite[] = new Array(payload.count);
  let id = 0;
  for (let index = 0; index < payload.count; index += 1) {
    id += payload.id[index];
    const flags = payload.flags[index];
    const connectors: Connector[] = FILTER_CONNECTORS.filter((_, bit) => flags & (8 << bit));
    sites[index] = {
      id,
      name: null,
      city: null,
      state: payload.states[payload.state[index]],
      lat: payload.lat[index] / SCALE,
      lng: payload.lng[index] / SCALE,
      network: payload.networks[payload.network[index]] || null,
      status: STATUS_CODES[flags & 3] ?? "E",
      vehicleClass: flags & 4 ? "LD" : null,
      maxKw: payload.kw[index],
      ports: payload.ports[index],
      connectors,
      truck: false,
    };
  }
  return sites;
}

/** Fills in names and cities. Returns the sites unchanged when the two files come from different snapshots. */
export function withNames(sites: FinderSite[], names: ContextNamesPayload, date: string): FinderSite[] {
  if (names.date !== date || names.count !== sites.length) return sites;
  return sites.map((site, index) => ({ ...site, name: names.name[index], city: names.city[index] }));
}
