import { STATE_NAMES } from "@/lib/data/labels";
import type { PlacesPayload } from "@/lib/finder/places";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { hasMegawatt } from "@/lib/hubs/chargers";
import type { Hub, HubAccess, HubStatus } from "@/lib/hubs/types";

/**
 * The small index the command palette searches: every hub on the list, every
 * interstate, and the census places within 50 miles of a hub. Built on the
 * server, served as JSON, and fetched by the browser only when the palette
 * first opens or the front page is asked for hubs near a place.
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
  lat: number | null;
  lng: number | null;
}

/** An interstate on the Routes page, found by its number: "I-10", "i10", "interstate 10". */
export interface SearchRoute {
  /** URL slug, e.g. "i-10". */
  id: string;
  /** "I-10". */
  name: string;
  /** Tells apart two interstates that share a number. */
  qualifier: string | null;
  /** As the freight network files it, e.g. "I10". */
  sign: string;
}

export interface SearchIndex {
  /** The list's checked date, YYYY-MM-DD. */
  checked: string;
  hubs: SearchHub[];
  routes: SearchRoute[];
  /** The places within 50 miles of a hub, in the gazetteer's own compact form. */
  places: PlacesPayload;
}

const NO_PLACES: PlacesPayload = { source: "", names: "", states: "", lat: [], lng: [], zoom: "" };

let request: Promise<SearchIndex> | undefined;

/** Fetches the index once per page load, for the palette and the front page alike; a failure can be retried. */
export function loadSearchIndex(): Promise<SearchIndex> {
  request ??= fetch("/search-index.json").then((response) => {
    if (!response.ok) throw new Error(`Search index: ${response.status}`);
    return response.json() as Promise<SearchIndex>;
  });
  request.catch(() => (request = undefined));
  return request;
}

export function hubHref(slug: string): string {
  return `/hubs/${slug}`;
}

export function routeHref(id: string): string {
  return `/routes/${id}`;
}

/** The words an interstate can be found by besides its name. */
export function routeKeywords(route: SearchRoute): string[] {
  const number = route.name.replace(/^I-/i, "");
  return [route.sign, `interstate ${number}`, ...(route.qualifier ? [route.qualifier] : [])];
}

/** Open hubs first, then being built, then announced; by name within each. Routes and places keep their order. */
export function buildSearchIndex(
  hubs: readonly Hub[],
  checked: string,
  routes: readonly SearchRoute[] = [],
  places: PlacesPayload = NO_PLACES,
): SearchIndex {
  const order: Record<HubStatus, number> = { open: 0, building: 1, announced: 2 };
  return {
    checked,
    routes: routes.map(({ id, name, qualifier, sign }) => ({ id, name, qualifier, sign })),
    places,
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
        lat: hub.lat,
        lng: hub.lng,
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
