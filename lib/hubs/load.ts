import "server-only";
/**
 * The hub list, bundled with the server code: data/hubs/hubs.json is
 * imported rather than read from disk, so it ships with every function that
 * needs it and changes only with a deploy. Pages use the cached reads in
 * ./queries.ts, not this.
 */
import listJson from "@/data/hubs/hubs.json";
import type { HubList } from "./types";

const LIST = listJson as unknown as HubList;

export function loadHubList(): HubList {
  return LIST;
}
