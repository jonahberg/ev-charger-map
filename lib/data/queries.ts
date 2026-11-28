import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { projectUsa } from "@/lib/geo/usa";
import { loadDataset } from "./load";
import { isTruckSite, summarize, type Summary } from "./stats";
import type { Station } from "./types";

/** Every cached read of the dataset carries this tag; the daily refresh revalidates it. */
export const DATASET_TAG = "dataset";

export async function getSummary(): Promise<Summary> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  return summarize(await loadDataset());
}

/** Public sites the federal data marks for medium- or heavy-duty trucks, any status. */
export async function getTruckSites(): Promise<Station[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const { stations } = await loadDataset();
  return stations.filter((station) => station.access === "public" && isTruckSite(station));
}

export async function getStation(id: number): Promise<Station | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const { stations } = await loadDataset();
  return stations.find((station) => station.id === id) ?? null;
}

/**
 * One dot per screen pixel that holds at least one open public fast-charging site,
 * as SVG path data on the static US map. Drawn with a round line cap.
 */
export async function getDustPath(): Promise<string> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const { stations } = await loadDataset();
  const pixels = new Set<string>();
  for (const station of stations) {
    if (station.status !== "E" || station.access !== "public") continue;
    const point = projectUsa(station.lng, station.lat);
    if (point) pixels.add(`${Math.round(point[0])} ${Math.round(point[1])}`);
  }
  return [...pixels].map((pixel) => `M${pixel}h0`).join("");
}
