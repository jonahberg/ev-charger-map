import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { federalDetails, type FederalDetail } from "@/lib/hubs/federal-detail";
import { getHub, HUBS_TAG } from "@/lib/hubs/queries";

/** What a hub's reviewed federal records say in full, from the current snapshot. */
export async function getFederalDetails(slug: string): Promise<FederalDetail[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const hub = await getHub(slug);
  if (!hub || hub.federalIds.length === 0) return [];
  const dataset = await loadDataset();
  return federalDetails(hub.federalIds, dataset.stations);
}
