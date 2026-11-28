/**
 * What changed between two snapshots, and whether a new pull looks complete
 * enough to store. Pure functions only.
 */
import { STATUS_NAME, type StatusName } from "./export";
import type { Dataset, Station, VehicleClass } from "./types";

/** The facts a reader needs to place a site that appeared or disappeared. */
export interface SiteFacts {
  status: StatusName;
  access: "public" | "private";
  maxKw: number;
  ports: number;
}

export interface Power {
  /** Highest rated DC fast power in kW. 0 = not reported. */
  maxKw: number;
  ports: number;
}

/** One change to one site. Name, place and class come from the newer record (the older one for removals). */
export interface Change<Before, After = Before> {
  id: number;
  name: string;
  city: string;
  state: string;
  vehicleClass: VehicleClass;
  before: Before;
  after: After;
}

export interface ChangeSet {
  /** Snapshot date of the newer dataset, YYYY-MM-DD. */
  date: string;
  /** Snapshot date it was compared with. */
  previousDate: string;
  added: Change<null, SiteFacts>[];
  removed: Change<SiteFacts, null>[];
  /** For example planned to open. */
  status: Change<StatusName>[];
  vehicleClass: Change<VehicleClass>[];
  /** Changes in highest rated power or port count. */
  power: Change<Power>[];
}

export type ChangeKind = "added" | "removed" | "status" | "vehicleClass" | "power";
export const CHANGE_KINDS: readonly ChangeKind[] = ["added", "removed", "status", "vehicleClass", "power"];

function ref(station: Station) {
  return {
    id: station.id,
    name: station.name,
    city: station.city,
    state: station.state,
    vehicleClass: station.vehicleClass,
  };
}

function facts(station: Station): SiteFacts {
  return {
    status: STATUS_NAME[station.status],
    access: station.access,
    maxKw: station.maxKw,
    ports: station.ports,
  };
}

/** Compares two snapshots site by site. Every list is sorted by site id. */
export function diffDatasets(previous: Dataset, next: Dataset): ChangeSet {
  const before = new Map(previous.stations.map((station) => [station.id, station]));
  const after = new Map(next.stations.map((station) => [station.id, station]));
  const set: ChangeSet = {
    date: next.date,
    previousDate: previous.date,
    added: [],
    removed: [],
    status: [],
    vehicleClass: [],
    power: [],
  };

  for (const station of [...after.values()].sort((a, b) => a.id - b.id)) {
    const old = before.get(station.id);
    if (!old) {
      set.added.push({ ...ref(station), before: null, after: facts(station) });
      continue;
    }
    if (old.status !== station.status) {
      set.status.push({ ...ref(station), before: STATUS_NAME[old.status], after: STATUS_NAME[station.status] });
    }
    if (old.vehicleClass !== station.vehicleClass) {
      set.vehicleClass.push({ ...ref(station), before: old.vehicleClass, after: station.vehicleClass });
    }
    if (old.maxKw !== station.maxKw || old.ports !== station.ports) {
      set.power.push({
        ...ref(station),
        before: { maxKw: old.maxKw, ports: old.ports },
        after: { maxKw: station.maxKw, ports: station.ports },
      });
    }
  }
  for (const station of [...before.values()].sort((a, b) => a.id - b.id)) {
    if (!after.has(station.id)) set.removed.push({ ...ref(station), before: facts(station), after: null });
  }
  return set;
}

export function changeCounts(set: ChangeSet): Record<ChangeKind, number> & { total: number } {
  const counts = {
    added: set.added.length,
    removed: set.removed.length,
    status: set.status.length,
    vehicleClass: set.vehicleClass.length,
    power: set.power.length,
  };
  return { ...counts, total: CHANGE_KINDS.reduce((sum, kind) => sum + counts[kind], 0) };
}

export function isEmptyChangeSet(set: ChangeSet): boolean {
  return changeCounts(set).total === 0;
}

/** A full pull has at least this many sites; fewer means AFDC sent a partial answer. */
export const MIN_STATIONS = 10_000;
/** A pull that shrinks below this share of the previous snapshot is treated as broken. */
export const MIN_SHARE_OF_PREVIOUS = 0.8;

export type PullCheck = { ok: true } | { ok: false; reason: string };

const count = (value: number) => value.toLocaleString("en-US");

/** Decides whether a new pull is safe to store. */
export function assessPull(next: number, previous: { count: number; date: string } | null): PullCheck {
  if (next < MIN_STATIONS) {
    return {
      ok: false,
      reason: `The pull has ${count(next)} sites. A complete pull has at least ${count(MIN_STATIONS)}, so it was not stored.`,
    };
  }
  if (previous && next < previous.count * MIN_SHARE_OF_PREVIOUS) {
    return {
      ok: false,
      reason:
        `The pull has ${count(next)} sites, under ${MIN_SHARE_OF_PREVIOUS * 100}% of the ` +
        `${count(previous.count)} in the ${previous.date} snapshot, so it was not stored.`,
    };
  }
  return { ok: true };
}

/** Days of non-empty change sets the index keeps. */
export const CHANGE_INDEX_DAYS = 180;

function daysBefore(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`) - days * 86_400_000;
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * Puts a change set into the index: replaces any set for the same date (a
 * rerun), drops empty sets and sets older than the window, newest first.
 */
export function updateChangeIndex(index: readonly ChangeSet[], set: ChangeSet, days = CHANGE_INDEX_DAYS): ChangeSet[] {
  const cutoff = daysBefore(set.date, days);
  const kept = index.filter((entry) => entry.date !== set.date);
  if (!isEmptyChangeSet(set)) kept.push(set);
  return kept
    .filter((entry) => entry.date > cutoff && !isEmptyChangeSet(entry))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
