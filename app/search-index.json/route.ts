import { cacheLife, cacheTag } from "next/cache";
import { DATASET_TAG, getSummary, getTruckSites } from "@/lib/data/queries";
import { buildSearchIndex, type SearchIndex } from "@/lib/search-index";

/** What the command palette searches. Cached like the page queries, so it prerenders. */
async function getSearchIndex(): Promise<SearchIndex> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const [summary, sites] = await Promise.all([getSummary(), getTruckSites()]);
  return buildSearchIndex(sites, summary.date);
}

export async function GET() {
  return Response.json(await getSearchIndex());
}
