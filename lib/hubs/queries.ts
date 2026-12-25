import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { networkName } from "@/lib/data/labels";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { federalFactsBySlug, type FederalFacts } from "./federal-detail";
import { federalFigures, type FederalFigures } from "./federal-summary";
import { loadHubList } from "./load";
import { withCurrentEstimate } from "./opening-estimate";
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
  const now = new Date();
  return loadHubList().hubs.map((hub) => withCurrentEstimate(hub, now));
}

export async function getHub(slug: string): Promise<Hub | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  const hub = loadHubList().hubs.find((entry) => entry.slug === slug);
  return hub ? withCurrentEstimate(hub, new Date()) : null;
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

export interface FederalRecords {
  /** The federal snapshot's date, YYYY-MM-DD. */
  date: string;
  /** What each hub's reviewed records say, keyed by slug; only hubs with a reviewed record in the snapshot. */
  facts: Record<string, FederalFacts>;
}

/** What every hub's reviewed federal records say, from the current snapshot. */
export async function getFederalRecords(): Promise<FederalRecords> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const dataset = await loadDataset();
  return { date: dataset.date, facts: federalFactsBySlug(loadHubList().hubs, dataset.stations) };
}

/** The figures /method gives for why the list is not built from federal records. */
export async function getFederalFigures(): Promise<FederalFigures> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const [dataset, { facts }] = await Promise.all([loadDataset(), getFederalRecords()]);
  return federalFigures(loadHubList().hubs, facts, dataset.stations, networkName);
}

/** A passed estimate must expire even if neither the hub nor the snapshot has changed. */
export async function federalAsOf(checked: string, snapshot: string): Promise<string> {
  "use cache";
  cacheLife("hours");
  const today = new Date().toISOString().slice(0, 10);
  return [checked, snapshot.slice(0, 10), today].sort()[2];
}
