import type { Connector, PortGroup, Station, Status, VehicleClass } from "./types";

/** The parts of a raw AFDC record this site reads. */
export interface RawStation {
  id: number;
  station_name: string;
  street_address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  latitude: number;
  longitude: number;
  ev_network?: string | null;
  status_code: string;
  access_code?: string | null;
  maximum_vehicle_class?: string | null;
  ev_dc_fast_num?: number | null;
  ev_connector_types?: string[] | null;
  ev_charging_units?: RawUnit[] | null;
  facility_type?: string | null;
  owner_type_code?: string | null;
  access_days_time?: string | null;
  ev_pricing?: string | null;
  station_phone?: string | null;
  open_date?: string | null;
  expected_date?: string | null;
  date_last_confirmed?: string | null;
  updated_at?: string | null;
  funding_sources?: string[] | null;
  restricted_access?: boolean | null;
}

interface RawUnit {
  charging_level?: string | null;
  port_count?: number | null;
  connectors?: Record<string, { power_kw?: number | null; port_count?: number | null }> | null;
}

const CONNECTOR_NAMES: Record<string, Connector> = {
  J1772COMBO: "CCS",
  TESLA: "NACS",
  CHADEMO: "CHAdeMO",
  J3271: "MCS",
  J1772: "J1772",
};

const DC_CONNECTORS: Connector[] = ["MCS", "CCS", "NACS", "CHAdeMO"];

function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function isoDate(value: string | null | undefined): string | null {
  const match = value?.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

/** Groups a site's DC fast ports by connector and rated power, largest power first. */
export function portGroups(units: RawUnit[] | null | undefined): PortGroup[] {
  const groups = new Map<string, PortGroup>();
  for (const unit of units ?? []) {
    if (unit.charging_level && unit.charging_level !== "dc_fast") continue;
    for (const [code, info] of Object.entries(unit.connectors ?? {})) {
      const connector = CONNECTOR_NAMES[code];
      const count = info?.port_count ?? 0;
      if (!connector || connector === "J1772" || count <= 0) continue;
      const kw = Math.round(info?.power_kw ?? 0);
      const key = `${connector}:${kw}`;
      const group = groups.get(key);
      if (group) group.count += count;
      else groups.set(key, { connector, kw, count });
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.kw - a.kw || DC_CONNECTORS.indexOf(a.connector) - DC_CONNECTORS.indexOf(b.connector),
  );
}

function vehicleClass(value: string | null | undefined): VehicleClass {
  return value === "HD" || value === "MD" || value === "LD" ? value : null;
}

function status(value: string): Status | null {
  return value === "E" || value === "P" || value === "T" ? value : null;
}

/** Converts one raw AFDC record. Returns null for records the site cannot place or classify. */
export function slimStation(raw: RawStation): Station | null {
  const code = status(raw.status_code);
  if (!code) return null;
  if (typeof raw.id !== "number" || !Number.isFinite(raw.latitude) || !Number.isFinite(raw.longitude)) return null;
  if (Math.abs(raw.latitude) > 90 || Math.abs(raw.longitude) > 180) return null;
  const name = text(raw.station_name);
  const state = text(raw.state);
  if (!name || !state) return null;

  const groups = portGroups(raw.ev_charging_units);
  const connectors = DC_CONNECTORS.filter((connector) =>
    (raw.ev_connector_types ?? []).some((codeName) => CONNECTOR_NAMES[codeName] === connector),
  );

  return {
    id: raw.id,
    name,
    street: text(raw.street_address),
    city: text(raw.city) ?? "",
    state,
    zip: text(raw.zip),
    lat: Math.round(raw.latitude * 1e5) / 1e5,
    lng: Math.round(raw.longitude * 1e5) / 1e5,
    network: text(raw.ev_network),
    status: code,
    access: raw.access_code === "private" ? "private" : "public",
    vehicleClass: vehicleClass(raw.maximum_vehicle_class),
    maxKw: groups.reduce((max, group) => Math.max(max, group.kw), 0),
    ports: raw.ev_dc_fast_num ?? groups.reduce((sum, group) => sum + group.count, 0),
    connectors,
    portGroups: groups,
    facility: text(raw.facility_type),
    owner: text(raw.owner_type_code),
    hours: text(raw.access_days_time),
    pricing: text(raw.ev_pricing),
    phone: text(raw.station_phone),
    opened: isoDate(raw.open_date),
    expected: isoDate(raw.expected_date),
    confirmed: isoDate(raw.date_last_confirmed),
    updated: isoDate(raw.updated_at),
    funding: (raw.funding_sources ?? []).filter(Boolean),
    restricted: raw.restricted_access ?? null,
  };
}

/** Converts raw records, drops unusable ones, removes duplicate ids and sorts by id. */
export function slimStations(raw: RawStation[]): Station[] {
  const byId = new Map<number, Station>();
  for (const record of raw) {
    const station = slimStation(record);
    if (station && !byId.has(station.id)) byId.set(station.id, station);
  }
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
