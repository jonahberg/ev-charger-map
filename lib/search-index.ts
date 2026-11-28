import { networkName, STATE_NAMES } from "@/lib/data/labels";
import { hasMegawatt } from "@/lib/data/stats";
import type { Station, Status } from "@/lib/data/types";

/**
 * The small index the command palette searches: every state, and every
 * public site that federal records mark for medium- or heavy-duty trucks.
 * Built on the server from the dataset, served as JSON, and fetched by the
 * browser only when the palette first opens.
 */

export interface SearchSite {
  id: number;
  name: string;
  city: string;
  state: string;
  /** Display name of the network. */
  network: string;
  vehicleClass: "HD" | "MD";
  status: Status;
  maxKw: number;
  ports: number;
  /** A megawatt (MCS) connector or a port rated at 1 MW or more. */
  megawatt: boolean;
}

export interface SearchState {
  /** Two-letter postal code, upper case. */
  code: string;
  name: string;
  /** Open public sites in the state that federal records mark for trucks. */
  openTruckSites: number;
}

export interface SearchIndex {
  /** Snapshot date, YYYY-MM-DD. */
  date: string;
  states: SearchState[];
  sites: SearchSite[];
}

export function stateHref(code: string): string {
  return `/states/${code.toLowerCase()}`;
}

export function siteHref(id: number): string {
  return `/sites/${id}`;
}

/** Builds the index from the truck sites (public, marked MD or HD, any status). */
export function buildSearchIndex(truckSites: Station[], date: string): SearchIndex {
  const marked = truckSites.filter((site) => site.vehicleClass === "HD" || site.vehicleClass === "MD");

  const open = new Map<string, number>();
  for (const site of marked) {
    if (site.status === "E") open.set(site.state, (open.get(site.state) ?? 0) + 1);
  }

  const states = Object.entries(STATE_NAMES)
    .map(([code, name]) => ({ code, name, openTruckSites: open.get(code) ?? 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sites = marked
    .map((site) => ({
      id: site.id,
      name: site.name,
      city: site.city,
      state: site.state,
      network: networkName(site.network),
      vehicleClass: site.vehicleClass as "HD" | "MD",
      status: site.status,
      maxKw: site.maxKw,
      ports: site.ports,
      megawatt: hasMegawatt(site),
    }))
    // Heavy-duty first, then open before planned, then the biggest sites.
    .sort(
      (a, b) =>
        Number(b.vehicleClass === "HD") - Number(a.vehicleClass === "HD") ||
        Number(a.status !== "E") - Number(b.status !== "E") ||
        b.ports - a.ports ||
        a.name.localeCompare(b.name),
    );

  return { date, states, sites };
}

/**
 * The words a site can be found by, besides its name: where it is, its
 * network, the vehicle class the federal record gives, whether it is
 * planned, and megawatt charging.
 */
export function siteKeywords(site: SearchSite): string[] {
  return [
    site.city,
    site.state,
    STATE_NAMES[site.state] ?? site.state,
    ...(site.network === "Not reported" ? [] : [site.network]),
    site.vehicleClass === "HD" ? "heavy-duty" : "medium-duty",
    ...(site.status === "P" ? ["planned"] : []),
    ...(site.megawatt ? ["megawatt", "MCS"] : []),
  ];
}

/** The words a state can be found by, besides its name. */
export function stateKeywords(state: SearchState): string[] {
  return [state.code];
}

/** Lower case, without accents or punctuation, split into words. */
export function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * How well a query matches an entry, 0 for no match. Every word typed has to
 * start a word of the label or of a keyword, so "san ber" finds San
 * Bernardino and "tx" finds Texas and the sites in it, without the scattered
 * letter matches a fuzzy filter allows across 300 site names. Label words
 * count more than keywords, whole words more than prefixes, and a label
 * that starts with the query ranks first.
 */
export function matchScore(query: string, label: string, keywords: readonly string[] = []): number {
  const typed = words(query);
  if (typed.length === 0) return 1;
  const own = words(label);
  const extra = keywords.flatMap(words);

  let score = 0;
  for (const word of typed) {
    if (own.includes(word)) score += 4;
    else if (own.some((part) => part.startsWith(word))) score += 3;
    else if (extra.includes(word)) score += 2;
    else if (extra.some((part) => part.startsWith(word))) score += 1;
    else return 0;
  }
  if (own.join(" ").startsWith(typed.join(" "))) score += 5;
  return score;
}
