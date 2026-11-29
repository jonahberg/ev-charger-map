import { STATE_NAMES } from "@/lib/data/labels";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { hasMegawatt } from "@/lib/hubs/stats";
import type { Hub, HubAccess, HubStatus } from "@/lib/hubs/types";

/**
 * The small index the command palette searches: every hub on the list. Built
 * on the server, served as JSON, and fetched by the browser only when the
 * palette first opens.
 */

export interface SearchHub {
  slug: string;
  name: string;
  operator: string;
  city: string;
  state: string;
  status: HubStatus;
  access: HubAccess;
  /** An MCS or Megacharger plug. */
  megawatt: boolean;
  confidence: Hub["confidence"];
}

export interface SearchIndex {
  /** The list's checked date, YYYY-MM-DD. */
  checked: string;
  hubs: SearchHub[];
}

export function hubHref(slug: string): string {
  return `/hubs/${slug}`;
}

/** Open hubs first, then being built, then announced; by name within each. */
export function buildSearchIndex(hubs: readonly Hub[], checked: string): SearchIndex {
  const order: Record<HubStatus, number> = { open: 0, building: 1, announced: 2 };
  return {
    checked,
    hubs: hubs
      .map((hub) => ({
        slug: hub.slug,
        name: hub.name,
        operator: hub.operator,
        city: hub.city,
        state: hub.state,
        status: hub.status,
        access: hub.access,
        megawatt: hasMegawatt(hub),
        confidence: hub.confidence,
      }))
      .sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name)),
  };
}

/** The words a hub can be found by, besides its name: operator, place, status, access and megawatt charging. */
export function hubKeywords(hub: SearchHub): string[] {
  return [
    hub.operator,
    hub.city,
    hub.state,
    STATE_NAMES[hub.state] ?? hub.state,
    STATUS_LABEL[hub.status].toLowerCase(),
    ...(hub.access === "unknown" ? [] : [ACCESS_LABEL[hub.access].toLowerCase()]),
    ...(hub.megawatt ? ["megawatt"] : []),
  ];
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
 * Bernardino and "tx" finds the hubs in Texas, without the scattered letter
 * matches a fuzzy filter allows. Label words count more than keywords, whole
 * words more than prefixes, and a label that starts with the query ranks first.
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
