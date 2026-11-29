/**
 * Counts of hubs for the pages. Every count carries how many of its hubs are
 * confirmed by their operators and how many rest on press reports alone, since
 * the site says both wherever it counts hubs.
 */
import type { Hub } from "./types";

export interface Count {
  total: number;
  /** Hubs with at least one source that is not press. */
  confirmed: number;
  /** Hubs that rest on press reports alone. */
  reported: number;
}

export function countHubs(hubs: readonly Hub[], keep: (hub: Hub) => boolean = () => true): Count {
  const count: Count = { total: 0, confirmed: 0, reported: 0 };
  for (const hub of hubs) {
    if (!keep(hub)) continue;
    count.total += 1;
    count[hub.confidence] += 1;
  }
  return count;
}

export const isOpen = (hub: Hub) => hub.status === "open";
export const isBuilding = (hub: Hub) => hub.status === "building";
export const isAnnounced = (hub: Hub) => hub.status === "announced";

/** Open to any truck. A hub whose access no source states is not counted. */
export const isAnyTruck = (hub: Hub) => hub.access === "any-truck";

/** At least one megawatt plug: an MCS or Megacharger entry. */
export function hasMegawatt(hub: Hub): boolean {
  return hub.chargers.some((entry) => entry.connector === "MCS" || entry.connector === "Megacharger");
}

/** A source states the hub has pull-through chargers or lanes. */
export function hasPullThrough(hub: Hub): boolean {
  return hub.pullThrough === true || (typeof hub.pullThrough === "number" && hub.pullThrough > 0);
}

export interface ChargerTotal {
  /** The sum of the counts a source gives. */
  total: number;
  /** Some entries have no count, so the hub has more than `total`. */
  partial: boolean;
  /** Any chargers are listed at all. When false, `total` is 0 and means "not stated", not none. */
  stated: boolean;
}

/** A hub's chargers added up, skipping entries without a count. */
export function chargerTotal(hub: Hub): ChargerTotal {
  let total = 0;
  let partial = false;
  for (const entry of hub.chargers) {
    if (entry.count === null) partial = true;
    else total += entry.count;
  }
  return { total, partial, stated: hub.chargers.length > 0 };
}

/** The highest power any charger at the hub is rated at, in kW, or null when none is stated. */
export function topKw(hub: Hub): number | null {
  const powers = hub.chargers.map((entry) => entry.kw).filter((kw): kw is number => kw !== null);
  return powers.length ? Math.max(...powers) : null;
}

export interface HubCounts {
  all: Count;
  open: Count;
  building: Count;
  announced: Count;
  /** The next three count every hub passed in; pass only open hubs to count those among open hubs. */
  anyTruck: Count;
  megawatt: Count;
  pullThrough: Count;
}

/** The counts the list's filters carry, in one pass per count. */
export function hubCounts(hubs: readonly Hub[]): HubCounts {
  return {
    all: countHubs(hubs),
    open: countHubs(hubs, isOpen),
    building: countHubs(hubs, isBuilding),
    announced: countHubs(hubs, isAnnounced),
    anyTruck: countHubs(hubs, isAnyTruck),
    megawatt: countHubs(hubs, hasMegawatt),
    pullThrough: countHubs(hubs, hasPullThrough),
  };
}
