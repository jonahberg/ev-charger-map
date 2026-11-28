import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "./load";
import { DATASET_TAG } from "./queries";
import { summarize, type Summary } from "./stats";
import type { Station } from "./types";

export interface YearCount {
  year: number;
  /** Open public truck sites (medium- or heavy-duty) that opened that year. */
  total: number;
  /** The heavy-duty ones among them. */
  heavy: number;
}

export interface HomeData {
  summary: Summary;
  /** The snapshot's year, and how many open heavy-duty sites opened in it. */
  year: number;
  heavyOpenedThisYear: number;
  statesWithTruckSite: number;
  statesWithHeavySite: number;
  /** The five most recent years, oldest first. */
  openedByYear: YearCount[];
  /** Open heavy-duty sites with the most fast ports. */
  largestOpen: Station[];
  /** The planned heavy-duty site with the most fast ports, if any. */
  largestPlanned: Station | null;
}

/** Everything the front page shows, computed from the current snapshot. */
export async function getHomeData(): Promise<HomeData> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  const summary = summarize(dataset);
  const year = Number(dataset.date.slice(0, 4));

  const publicSites = dataset.stations.filter((station) => station.access === "public");
  const openTruck = publicSites.filter(
    (station) => station.status === "E" && (station.vehicleClass === "HD" || station.vehicleClass === "MD"),
  );
  const heavy = publicSites.filter((station) => station.vehicleClass === "HD");
  const openHeavy = heavy.filter((station) => station.status === "E");

  const openedByYear: YearCount[] = [];
  for (let y = year - 4; y <= year; y++) {
    const opened = openTruck.filter((station) => station.opened?.startsWith(String(y)));
    openedByYear.push({ year: y, total: opened.length, heavy: opened.filter((s) => s.vehicleClass === "HD").length });
  }

  const byPorts = (a: Station, b: Station) => b.ports - a.ports || a.name.localeCompare(b.name);
  return {
    summary,
    year,
    heavyOpenedThisYear: openHeavy.filter((station) => station.opened?.startsWith(String(year))).length,
    statesWithTruckSite: new Set(openTruck.map((station) => station.state)).size,
    statesWithHeavySite: new Set(openHeavy.map((station) => station.state)).size,
    openedByYear,
    largestOpen: [...openHeavy].sort(byPorts).slice(0, 5),
    largestPlanned: heavy.filter((station) => station.status === "P").sort(byPorts)[0] ?? null,
  };
}
