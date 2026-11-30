/**
 * Federal station records near a point, for the weekly re-check's leads
 * (lib/hubs/leads.ts): an index of the AFDC snapshot, and the fast-charging
 * records within a distance that no reviewer has matched to a hub. Nearness
 * is a lead to research, never a match; a hub's `federalIds` are set by a
 * person.
 */
import { distanceMiles } from "../geo/distance";
import type { Station } from "../data/types";
import type { Hub } from "./types";

/** How near an unreviewed record has to be to a hub to be worth a look. */
export const POSSIBLE_MATCH_METERS = 300;

const METERS_PER_MILE = 1609.344;
/** Grid cells of 0.01 degrees, about 1.1 km north to south: wider than 300 m everywhere in the U.S. */
const CELL = 100;

export interface FederalIndex {
  byId: Map<number, Station>;
  cells: Map<string, Station[]>;
  /** Records a reviewer has matched to some hub; they are never another hub's lead. */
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
