/**
 * What federal station records say about a hub, from the AFDC snapshot and the
 * record ids a reviewer matched to it (`federalIds`). The labels are the ones
 * AGENTS.md defines. "Matches" and "Missing" need a reviewer; proximity alone
 * only ever gives "Possible match".
 *
 * For a reviewed hub, in this order:
 *   Missing        no reviewed id, or none of its ids is in the snapshot
 *   Says planned   the hub is open and every record is planned
 *   Differs        no record agrees with the hub's status: none open for an open hub, one open for a
 *                  hub not yet open, or only temporarily unavailable records for a hub not yet open
 *   No truck mark  no record marks a medium- or heavy-duty vehicle class
 *   Differs        the agreeing records' fast ports differ from the hub's charger total ("Lists 24 ports")
 *   Matches        otherwise: a reviewed record agrees with the hub's status (open for an open hub,
 *                  planned for one being built or announced) and, where the hub gives one, its
 *                  charger count. Counts are compared only when every charger entry has a count.
 *
 * For an unreviewed hub: Possible match when a federal record lies within
 * 300 m of a point not taken from its city's center, otherwise Not yet checked.
 */
import { distanceMiles } from "../geo/distance";
import type { Station, Status, VehicleClass } from "../data/types";
import { chargerTotal } from "./stats";
import type { Hub } from "./types";

export type FederalLabelKind =
  "matches" | "differs" | "says-planned" | "no-truck-mark" | "missing" | "possible-match" | "not-checked";

export const FEDERAL_LABEL: Record<FederalLabelKind, string> = {
  matches: "Matches",
  differs: "Differs",
  "says-planned": "Says planned",
  "no-truck-mark": "No truck mark",
  missing: "Missing",
  "possible-match": "Possible match",
  "not-checked": "Not yet checked",
};

/** The parts of a federal record a hub page shows beside the label. */
export interface FederalRecord {
  id: number;
  name: string;
  city: string;
  state: string;
  status: Status;
  vehicleClass: VehicleClass;
  ports: number;
  maxKw: number;
  /** Meters from the hub's point; null when the hub has no usable point. */
  meters: number | null;
}

export interface FederalLabel {
  kind: FederalLabelKind;
  /** The word or two shown, e.g. "Differs". */
  label: string;
  /** How it differs, e.g. "Lists 24 ports"; null otherwise. */
  detail: string | null;
  /** The reviewed records found, or the unreviewed ones nearby, nearest first. */
  records: FederalRecord[];
  /** Fast ports across the reviewed records; null when none was found. */
  federalPorts: number | null;
}

/** How near an unreviewed record has to be to count as a possible match. */
export const POSSIBLE_MATCH_METERS = 300;

const METERS_PER_MILE = 1609.344;
/** Grid cells of 0.01 degrees, about 1.1 km north to south: wider than 300 m everywhere in the U.S. */
const CELL = 100;

export interface FederalIndex {
  byId: Map<number, Station>;
  cells: Map<string, Station[]>;
  /** Records a reviewer has matched to some hub; they are never another hub's possible match. */
  claimed: Set<number>;
}

const cellKey = (lat: number, lng: number) => `${Math.floor(lat * CELL)}:${Math.floor(lng * CELL)}`;

/** Indexes the snapshot once for many lookups. Pass the hub list so reviewed records are known. */
export function indexStations(stations: readonly Station[], hubs: readonly Hub[] = []): FederalIndex {
  const byId = new Map<number, Station>();
  const cells = new Map<string, Station[]>();
  for (const station of stations) {
    byId.set(station.id, station);
    const key = cellKey(station.lat, station.lng);
    const cell = cells.get(key);
    if (cell) cell.push(station);
    else cells.set(key, [station]);
  }
  return { byId, cells, claimed: new Set(hubs.flatMap((hub) => hub.federalIds)) };
}

function usablePoint(hub: Hub): { lat: number; lng: number } | null {
  if (hub.lat === null || hub.lng === null || hub.coordsFrom === null || hub.coordsFrom === "city")
    return null;
  return { lat: hub.lat, lng: hub.lng };
}

function record(station: Station, point: { lat: number; lng: number } | null): FederalRecord {
  return {
    id: station.id,
    name: station.name,
    city: station.city,
    state: station.state,
    status: station.status,
    vehicleClass: station.vehicleClass,
    ports: station.ports,
    maxKw: station.maxKw,
    meters: point ? Math.round(distanceMiles(point, station) * METERS_PER_MILE) : null,
  };
}

/** Federal fast-charging records within `meters` of a point that no reviewer has matched to a hub, nearest first. */
export function recordsNear(
  index: FederalIndex,
  point: { lat: number; lng: number },
  meters: number,
): Station[] {
  const row = Math.floor(point.lat * CELL);
  const column = Math.floor(point.lng * CELL);
  const found: { station: Station; meters: number }[] = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (const station of index.cells.get(`${row + dy}:${column + dx}`) ?? []) {
        if (station.ports <= 0 || index.claimed.has(station.id)) continue;
        const distance = distanceMiles(point, station) * METERS_PER_MILE;
        if (distance <= meters) found.push({ station, meters: distance });
      }
    }
  }
  return found
    .sort((a, b) => a.meters - b.meters || a.station.id - b.station.id)
    .map((entry) => entry.station);
}

const label = (
  kind: FederalLabelKind,
  detail: string | null,
  records: FederalRecord[],
  federalPorts: number | null,
): FederalLabel => ({
  kind,
  label: FEDERAL_LABEL[kind],
  detail,
  records,
  federalPorts,
});

/** "24 ports", "1 port", "12 open ports". */
const portWord = (count: number, kind = "") => `${count}${kind} ${count === 1 ? "port" : "ports"}`;

export function federalLabel(hub: Hub, index: FederalIndex): FederalLabel {
  const point = usablePoint(hub);

  if (!hub.federalReviewed) {
    const near = point ? recordsNear(index, point, POSSIBLE_MATCH_METERS) : [];
    return near.length
      ? label(
          "possible-match",
          null,
          near.map((station) => record(station, point)),
          null,
        )
      : label("not-checked", null, [], null);
  }

  const stations = hub.federalIds
    .map((id) => index.byId.get(id))
    .filter((station): station is Station => !!station);
  if (hub.federalIds.length === 0) return label("missing", null, [], null);
  if (stations.length === 0) return label("missing", "Its record is no longer listed", [], null);

  const records = stations.map((station) => record(station, point));
  const ports = stations.reduce((sum, station) => sum + station.ports, 0);
  const anyOpen = stations.some((station) => station.status === "E");
  // The records whose status agrees with the hub's: open for an open hub, planned for one being built or announced.
  const agreeing = stations.filter((station) => station.status === (hub.status === "open" ? "E" : "P"));

  if (hub.status === "open" && !anyOpen) {
    if (stations.every((station) => station.status === "P"))
      return label("says-planned", null, records, ports);
    return label("differs", "Says temporarily unavailable", records, ports);
  }
  if (hub.status !== "open" && anyOpen) return label("differs", "Says open", records, ports);
  if (agreeing.length === 0) return label("differs", "Says temporarily unavailable", records, ports);
  if (!stations.some((station) => station.vehicleClass === "HD" || station.vehicleClass === "MD")) {
    return label("no-truck-mark", null, records, ports);
  }
  // Counts are compared on the agreeing records alone: planned ports beside open ones are not built yet.
  const agreeingPorts = agreeing.reduce((sum, station) => sum + station.ports, 0);
  const chargers = chargerTotal(hub);
  if (chargers.stated && !chargers.partial && chargers.total !== agreeingPorts) {
    const which = agreeing.length < stations.length ? (hub.status === "open" ? " open" : " planned") : "";
    return label("differs", `Lists ${portWord(agreeingPorts, which)}`, records, ports);
  }
  return label("matches", null, records, ports);
}

/** Every hub's label, keyed by slug. */
export function federalLabels(
  hubs: readonly Hub[],
  stations: readonly Station[],
): Record<string, FederalLabel> {
  const index = indexStations(stations, hubs);
  return Object.fromEntries(hubs.map((hub) => [hub.slug, federalLabel(hub, index)]));
}
