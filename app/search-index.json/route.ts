import { cacheLife, cacheTag } from "next/cache";
import { getCheckedDate, getHubs, HUBS_TAG } from "@/lib/hubs/queries";
import { buildSearchIndex, type SearchIndex } from "@/lib/search-index";

/** What the command palette searches. Cached like the page queries, so it prerenders. */
async function getSearchIndex(): Promise<SearchIndex> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  const [hubs, checked] = await Promise.all([getHubs(), getCheckedDate()]);
  return buildSearchIndex(hubs, checked);
}

export async function GET() {
  return Response.json(await getSearchIndex());
}
