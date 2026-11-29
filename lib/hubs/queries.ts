import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { networkName } from "@/lib/data/labels";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { markedEvidence } from "./evidence";
import { federalLabels, type FederalLabel } from "./federal";
import { mediumDutyMarks } from "./federal-summary";
import { loadHubList } from "./load";
import type { Hub } from "./types";

/**
 * Every cached read of the hub list carries this tag. Reads that also use the
 * federal snapshot carry DATASET_TAG, so the daily refresh moves them.
 */
export const HUBS_TAG = "hubs";

/** Every hub, sorted by state, city and name. */
export async function getHubs(): Promise<Hub[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  return loadHubList().hubs;
}

export async function getHub(slug: string): Promise<Hub | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  return loadHubList().hubs.find((hub) => hub.slug === slug) ?? null;
}

export async function getHubSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  return loadHubList().hubs.map((hub) => hub.slug);
}

/** The list's checked date: the latest date any hub was checked, YYYY-MM-DD. */
export async function getCheckedDate(): Promise<string> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  return loadHubList()
    .hubs.map((hub) => hub.checked)
    .reduce((latest, date) => (date > latest ? date : latest), "");
}

export interface FederalCheck {
  /** The federal snapshot's date, YYYY-MM-DD. */
  date: string;
  /** Every hub's federal label, keyed by slug. */
  labels: Record<string, FederalLabel>;
}

/** Every hub's federal label, computed from the current snapshot. */
export async function getFederalCheck(): Promise<FederalCheck> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const dataset = await loadDataset();
  return { date: dataset.date, labels: federalLabels(loadHubList().hubs, dataset.stations) };
}

/** One hub's federal label, or null for an unknown slug. */
export async function getHubFederal(slug: string): Promise<FederalLabel | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const { labels } = await getFederalCheck();
  return labels[slug] ?? null;
}

/** How many open public sites federal records mark for trucks, and how many of those show any sign of serving them. */
export async function getMarkedEvidence(): Promise<{ date: string; marked: number; withSign: number }> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return { date: dataset.date, ...markedEvidence(dataset.stations) };
}

/** The networks that mark nearly all their open public sites medium-duty, by name, most marks first. */
export async function getBlanketNetworks(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return mediumDutyMarks(dataset.stations).networks.map((network) => networkName(network.code));
}
