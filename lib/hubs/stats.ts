/**
 * Counts of hubs for the pages. Every count carries how many of its hubs are
 * confirmed by their operators and how many rest on press reports alone, since
 * the site says both wherever it counts hubs.
 */
import { hasMegawatt } from "./chargers";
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

/** A source states the hub has pull-through chargers or lanes. */
export function hasPullThrough(hub: Hub): boolean {
  return hub.pullThrough === true || (typeof hub.pullThrough === "number" && hub.pullThrough > 0);
}

/** The words in a source that say trailers may not come in: "Trailers: Not permitted". Nothing looser. */
const NO_TRAILERS = /\b(not permitted|no trailers)\b/i;

/**
 * The hub does not permit trailers: its trailer note, a source's own words,
 * says "not permitted" or "no trailers". A tractor can charge there only
 * without its trailer. False when no source says so, which is not a yes.
 */
export function noTrailers(hub: Pick<Hub, "trailerNote">): boolean {
  return hub.trailerNote !== null && NO_TRAILERS.test(hub.trailerNote);
}

/** The flag the pages show beside who can use a hub that does not permit trailers. */
export const NO_TRAILERS_LABEL = "No trailers";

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
