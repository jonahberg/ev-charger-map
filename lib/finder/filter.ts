import { networkName, STATE_NAMES } from "@/lib/data/labels";
import { formatPower } from "@/lib/format";
import { activeFilters, DEFAULT_FILTERS, type Filters, type Reach } from "./state";
import type { FinderSite } from "./types";

/** Whether a site passes every filter except the ones in `skip`. */
export function matches(
  site: FinderSite,
  filters: Filters,
  saved: ReadonlySet<number>,
  skip: ReadonlySet<keyof Filters> = new Set(),
): boolean {
  if (!skip.has("reach")) {
    if (filters.reach === "hd" && site.vehicleClass !== "HD") return false;
    if (filters.reach === "trucks" && !site.truck) return false;
  }
  if (!skip.has("minKw") && filters.minKw && site.maxKw < filters.minKw) return false;
  if (
    !skip.has("connectors") &&
    filters.connectors.length &&
    !filters.connectors.some((connector) => site.connectors.includes(connector))
  ) {
    return false;
  }
  if (!skip.has("status")) {
    if (filters.status === "open" && site.status !== "E") return false;
    if (filters.status === "planned" && site.status !== "P") return false;
  }
  if (!skip.has("network") && filters.network && site.network !== filters.network) return false;
  if (!skip.has("state") && filters.state && site.state !== filters.state) return false;
  if (!skip.has("saved") && filters.saved && !saved.has(site.id)) return false;
  return true;
}

export function applyFilters(
  sites: readonly FinderSite[],
  filters: Filters,
  saved: ReadonlySet<number>,
): FinderSite[] {
  return sites.filter((site) => matches(site, filters, saved));
}

/** What to call the sites a reach setting covers, in a sentence. */
export const REACH_NOUN: Record<Reach, string> = {
  hd: "marked for heavy-duty trucks",
  trucks: "marked for medium- or heavy-duty trucks",
  every: "with public fast charging",
};

/** Plain words for each filter that is set, in the order the panel lists them. */
export function describeFilters(filters: Filters): string[] {
  const words: string[] = [];
  if (filters.minKw) words.push(`${formatPower(filters.minKw)} or more`);
  if (filters.connectors.length) words.push(joinOr(filters.connectors));
  if (filters.status === "open") words.push("open");
  if (filters.status === "planned") words.push("planned");
  if (filters.network) words.push(`on ${networkName(filters.network)}`);
  if (filters.state) words.push(`in ${STATE_NAMES[filters.state] ?? filters.state}`);
  if (filters.saved) words.push("saved in this browser");
  return words;
}

function joinOr(values: readonly string[]): string {
  if (values.length <= 1) return values.join("");
  return `${values.slice(0, -1).join(", ")} or ${values[values.length - 1]}`;
}

const LOOSEN_LABEL: Record<keyof Filters, (filters: Filters) => string> = {
  reach: (filters) =>
    filters.reach === "hd" ? "Include medium-duty sites" : "Show every fast-charging site",
  minKw: () => "Allow any power",
  connectors: () => "Allow any connector",
  status: () => "Show open and planned sites",
  network: () => "Allow any network",
  state: () => "Show every state",
  saved: () => "Show sites you have not saved",
};

export interface Loosening {
  key: keyof Filters;
  /** A button label, like "Allow any connector". */
  label: string;
  /** Sites that would show once this one filter is cleared. */
  count: number;
}

/**
 * For an empty or thin result, the single filter whose removal shows the most
 * sites. Reach widens one step (heavy-duty to medium-duty, medium-duty to every
 * site) and only when the wider set is loaded; other filters reset to their default.
 */
export function bestLoosening(
  sites: readonly FinderSite[],
  filters: Filters,
  saved: ReadonlySet<number>,
  everyLoaded: boolean,
): Loosening | null {
  let best: Loosening | null = null;
  for (const key of activeFilters(filters)) {
    const relaxed: Filters =
      key === "reach"
        ? { ...filters, reach: filters.reach === "hd" ? "trucks" : "every" }
        : { ...filters, [key]: DEFAULT_FILTERS[key] };
    if (relaxed.reach === "every" && !everyLoaded) continue;
    let count = 0;
    for (const site of sites) if (matches(site, relaxed, saved)) count += 1;
    if (count > 0 && (!best || count > best.count)) best = { key, label: LOOSEN_LABEL[key](filters), count };
  }
  return best;
}

/** Widening reach goes one step at a time; every other filter returns to its default. */
export function loosen(filters: Filters, key: keyof Filters): Filters {
  if (key === "reach") return { ...filters, reach: filters.reach === "hd" ? "trucks" : "every" };
  return { ...filters, [key]: DEFAULT_FILTERS[key] };
}

/** Counts of sites per value of one field, among sites that pass every other filter. */
export function facetCounts(
  sites: readonly FinderSite[],
  filters: Filters,
  saved: ReadonlySet<number>,
  field: "network" | "state",
): Map<string, number> {
  const skip = new Set<keyof Filters>([field]);
  const counts = new Map<string, number>();
  for (const site of sites) {
    const value = site[field];
    if (!value || !matches(site, filters, saved, skip)) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}
