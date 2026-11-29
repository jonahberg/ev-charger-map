import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "./load";
import { summarize, type Summary } from "./stats";

/** Every cached read of the dataset carries this tag; the daily refresh revalidates it. */
export const DATASET_TAG = "dataset";

export async function getSummary(): Promise<Summary> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  return summarize(await loadDataset());
}
