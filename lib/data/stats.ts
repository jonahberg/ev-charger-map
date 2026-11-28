import type { Dataset, Station } from "./types";

export type ClassKey = "HD" | "MD" | "LD" | "none";

export interface ClassCounts {
  HD: number;
  MD: number;
  LD: number;
  none: number;
  total: number;
}

export function classKey(station: Station): ClassKey {
  return station.vehicleClass ?? "none";
}

export function countByClass(stations: Iterable<Station>): ClassCounts {
  const counts: ClassCounts = { HD: 0, MD: 0, LD: 0, none: 0, total: 0 };
  for (const station of stations) {
    counts[classKey(station)] += 1;
    counts.total += 1;
  }
  return counts;
}

/** A site with a megawatt (MCS) connector or a port rated at 1 MW or more. */
export function hasMegawatt(station: Station): boolean {
  return station.connectors.includes("MCS") || station.maxKw >= 1000;
}

/** True when the federal record says a medium- or heavy-duty truck can use the site. */
export function isTruckSite(station: Station): boolean {
  return station.vehicleClass === "HD" || station.vehicleClass === "MD";
}

export interface Summary {
  /** Snapshot date, YYYY-MM-DD. */
  date: string;
  fetchedAt: string;
  /** Public sites with DC fast charging, by status. */
  open: ClassCounts;
  planned: ClassCounts;
  unavailable: ClassCounts;
  /** Private (fleet-only) sites with DC fast charging that are open. */
  privateOpen: ClassCounts;
  megawattOpen: number;
  megawattPlanned: number;
  /** DC fast ports at open public heavy-duty sites. */
  heavyDutyPorts: number;
  /** Open public heavy-duty sites per state, most first. */
  heavyDutyByState: { state: string; count: number }[];
}

export function summarize(dataset: Dataset): Summary {
  const publicSites = dataset.stations.filter((station) => station.access === "public");
  const open = publicSites.filter((station) => station.status === "E");
  const planned = publicSites.filter((station) => station.status === "P");
  const openHeavy = open.filter((station) => station.vehicleClass === "HD");

  const perState = new Map<string, number>();
  for (const station of openHeavy) perState.set(station.state, (perState.get(station.state) ?? 0) + 1);

  return {
    date: dataset.date,
    fetchedAt: dataset.fetchedAt,
    open: countByClass(open),
    planned: countByClass(planned),
    unavailable: countByClass(publicSites.filter((station) => station.status === "T")),
    privateOpen: countByClass(
      dataset.stations.filter((station) => station.access === "private" && station.status === "E"),
    ),
    megawattOpen: open.filter(hasMegawatt).length,
    megawattPlanned: planned.filter(hasMegawatt).length,
    heavyDutyPorts: openHeavy.reduce((sum, station) => sum + station.ports, 0),
    heavyDutyByState: [...perState.entries()]
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state)),
  };
}
