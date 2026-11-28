import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { methodFacts, type MethodFacts } from "@/lib/data/site-page";

/** The figures the methodology and data pages quote, from the current snapshot. */
export async function getMethodFacts(): Promise<MethodFacts> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  return methodFacts(await loadDataset());
}
