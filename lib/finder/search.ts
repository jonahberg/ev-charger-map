import { fold } from "./places";
import type { FinderSite } from "./types";

export interface SiteSearchEntry {
  site: FinderSite;
  name: string;
  city: string;
}

/** Folded names and cities of the sites that have a name, ready to search. */
export function siteSearchIndex(sites: readonly FinderSite[]): SiteSearchEntry[] {
  return sites
    .filter((site) => site.name)
    .map((site) => ({ site, name: fold(site.name!), city: fold(site.city ?? "") }));
}

/**
 * Sites whose name or city matches the query. Truck sites come before any
 * other site; within each, names that start with the query come before names
 * or cities with a word that does. Needs at least two characters.
 */
export function searchSites(index: readonly SiteSearchEntry[], query: string, limit: number): FinderSite[] {
  const needle = fold(query);
  if (needle.length < 2) return [];
  const tiers: FinderSite[][] = [[], [], [], []];
  const word = ` ${needle}`;
  for (const entry of index) {
    const tier = entry.name.startsWith(needle) ? 0 : ` ${entry.name} ${entry.city}`.includes(word) ? 1 : -1;
    if (tier < 0) continue;
    const bucket = tiers[tier + (entry.site.truck ? 0 : 2)];
    if (bucket.length < limit) bucket.push(entry.site);
    if (tiers[0].length >= limit) break;
  }
  return tiers.flat().slice(0, limit);
}
