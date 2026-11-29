import { cacheLife, cacheTag } from "next/cache";
import { INTERSTATES } from "@/lib/corridors/data";
import { placesNearHubs } from "@/lib/hubs/place-index";
import { getCheckedDate, getHubs, HUBS_TAG } from "@/lib/hubs/queries";
import { buildSearchIndex, type SearchIndex } from "@/lib/search-index";

/**
 * What the command palette searches: every hub, every interstate and the places within 50 miles of a hub.
 * The front page reads its places too, for `?near=`. Cached like the page queries, so it prerenders.
 */
async function getSearchIndex(): Promise<SearchIndex> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG);
  const [hubs, checked] = await Promise.all([getHubs(), getCheckedDate()]);
  return buildSearchIndex(hubs, checked, INTERSTATES.routes, placesNearHubs(hubs));
}

export async function GET() {
  return Response.json(await getSearchIndex());
}
