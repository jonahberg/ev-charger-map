/**
 * The hub list build, as pure functions: `scripts/build-hubs.ts` reads the
 * files and writes the result, and `scripts/geocode-hubs.ts` uses
 * `collectRecords` to find the addresses it needs.
 *
 * Inputs, all in data/hubs/research/:
 *   *.json          researcher records: an array, or { note, records } (the audit seed)
 *   review.json     reviewer decisions keyed by slug (see ReviewEntry)
 *   geocode.json    U.S. Census Bureau geocoder results keyed by `addressKey`
 */
import { distanceMiles } from "../geo/distance";
import { addressKey, normalizeRecord } from "./normalize";
import type { Hub } from "./types";
import { compareHubs, findDuplicates, validateHub } from "./validate";

/** The one-time seed made from the audit table. Any researcher record for the same hub replaces it. */
export const SEED_FILE = "00-audit-seed.json";

/** Files in the research folder that are not researcher records. */
export const NOT_RECORDS = new Set(["review.json", "geocode.json"]);

export interface ResearchFile {
  /** The file's name, e.g. "01-west.json". */
  file: string;
  records: unknown[];
}

/** What a reviewer decided about one hub, keyed by its slug in review.json. */
export interface ReviewEntry {
  /** AFDC station ids the reviewer matched to the hub. */
  federalIds?: number[];
  /** The reviewer looked for the hub in the federal data. Defaults to true when ids are given. */
  federalReviewed?: boolean;
  /** Leave the record out of the list. Needs a reason. */
  drop?: boolean;
  reason?: string;
  /** Limits a drop to the record from this research file, when two files hold the same slug. */
  file?: string;
  /** Field overrides, in the researcher's shape, applied before anything else. */
  set?: Record<string, unknown>;
  /** The reviewer's working note. Stays in review.json. */
  note?: string;
}

export type Review = Record<string, ReviewEntry>;

export interface GeocodeEntry {
  /** The one-line address sent to the geocoder. */
  query: string;
  lat: number | null;
  lng: number | null;
  /** The address the geocoder matched, or null for a miss. */
  matched: string | null;
  /** When it was asked, YYYY-MM-DD. */
  asked: string;
  /** Set by a person who judged the match wrong, with why. The build then skips it; the answer stays on record. */
  rejected?: string;
}

export type GeocodeCache = Record<string, GeocodeEntry>;

export interface Point {
  lat: number;
  lng: number;
}

export interface BuildInput {
  files: ResearchFile[];
  review: Review;
  geocode: GeocodeCache;
  /** A federal record's point by AFDC id, or null when the snapshot has no such record. */
  federalPoint: (id: number) => Point | null;
  /** The center of a city, or null when the gazetteer has no place by that name in that state. */
  cityPoint: (city: string, state: string) => Point | null;
}

export interface BuildOutput {
  hubs: Hub[];
  /** Any error means the list must not be written. */
  errors: string[];
  /** Things a person should look at, which do not stop the build. */
  notices: string[];
}

/*
 * review.json, by example:
 *
 *   "wattev-san-bernardino": { "federalReviewed": true, "federalIds": [347227], "note": "..." },
 *   "wattev-stockton": { "set": { "coordsFrom": "city" }, "note": "the operator's pin is a placeholder" },
 *   "some-hub": { "drop": true, "reason": "single-fleet depot", "file": "00-audit-seed.json" }
 *
 * `set` takes researcher field names and values; setting coordsFrom to "city"
 * keeps the record's point and marks it approximate.
 */

/** A record on its way through the build. */
export interface Entry {
  file: string;
  /** 1-based position in its file. */
  position: number;
  hub: Hub;
  seed: boolean;
}

/** A geocoder point this far from its city's center, or from its reviewed federal record, gets a second look. */
const FAR_FROM_CITY_MILES = 30;
const FAR_FROM_FEDERAL_MILES = 1;

export function label(entry: Entry): string {
  return `${entry.file} #${entry.position} (${entry.hub.name || "no name"}, ${entry.hub.city || "no city"})`;
}

/**
 * Every researcher record, normalized, with the reviewer's overrides applied
 * and dropped records left out. Slugs come from the record as researched, so
 * an override never moves a record's key in review.json.
 */
export function collectRecords(
  files: ResearchFile[],
  review: Review,
): { entries: Entry[]; errors: string[]; notices: string[]; dropped: Set<string> } {
  const entries: Entry[] = [];
  const errors: string[] = [];
  const notices: string[] = [];
  const dropped = new Set<string>();
  for (const { file, records } of files) {
    records.forEach((raw, index) => {
      const first = normalizeRecord(raw);
      const decision = review[first.hub.slug];
      const { hub, warnings } = decision?.set
        ? normalizeRecord({ ...(raw as object), ...decision.set })
        : first;
      hub.slug = first.hub.slug;
      const entry: Entry = { file, position: index + 1, hub, seed: file === SEED_FILE };
      for (const warning of warnings) notices.push(`${label(entry)}: ${warning}`);
      if (decision?.drop && (!decision.file || decision.file === file)) {
        if (!decision.reason?.trim()) errors.push(`review.json drops ${hub.slug} without a reason`);
        notices.push(`${label(entry)}: dropped by review.json: ${decision.reason ?? "no reason given"}`);
        dropped.add(hub.slug);
        return;
      }
      entries.push(entry);
    });
  }
  return { entries, errors, notices, dropped };
}

/** The first word of an operator's name, lower case: "Terawatt Infrastructure" and "Terawatt" meet. */
function operatorWord(operator: string): string {
  return (
    operator
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .find(Boolean) ?? ""
  );
}

/**
 * Keeps one record per slug and per street address. Where a seed record and a
 * researcher record collide, the researcher's wins and inherits the seed's
 * review entry if it has none of its own. A seed record also gives way to a
 * researcher record with the same operator, city and state when either has no
 * street, since then neither slug nor address can tell them apart. Two
 * researcher records that collide are an error.
 */
export function dedupe(
  entries: Entry[],
  review: Review,
): {
  kept: Entry[];
  /** Winner slug to the seed slug whose review entry it takes. */
  inherited: Map<string, string>;
  /** Seed slugs that gave way, so their review entries are accounted for. */
  replaced: Set<string>;
  errors: string[];
  notices: string[];
} {
  const errors: string[] = [];
  const notices: string[] = [];
  const inherited = new Map<string, string>();
  const replaced = new Set<string>();
  let kept = entries;

  const giveWay = (seed: Entry, winner: Entry, what: string) => {
    notices.push(`${label(seed)} is replaced by ${label(winner)} (same ${what})`);
    replaced.add(seed.hub.slug);
    const to = winner.hub.slug;
    if (seed.hub.slug === to || !review[seed.hub.slug]) return;
    if (!review[to] && !inherited.has(to)) {
      inherited.set(to, seed.hub.slug);
      notices.push(`review.json: the entry for ${seed.hub.slug} now applies to ${to}; move it there`);
    } else {
      notices.push(
        `review.json: the entry for ${seed.hub.slug} is unused now that ${to} replaces it; delete it`,
      );
    }
  };

  const pass = (keyOf: (entry: Entry) => string | null, what: string) => {
    const groups = new Map<string, Entry[]>();
    for (const entry of kept) {
      const key = keyOf(entry);
      if (key === null) continue;
      groups.set(key, [...(groups.get(key) ?? []), entry]);
    }
    const out = new Set<Entry>();
    for (const [key, group] of groups) {
      if (group.length < 2) continue;
      const research = group.filter((entry) => !entry.seed);
      const seeds = group.filter((entry) => entry.seed);
      if (research.length > 0) {
        for (const seed of seeds) {
          out.add(seed);
          giveWay(seed, research[0], what);
        }
      }
      const left = research.length > 0 ? research : seeds;
      if (left.length > 1) {
        errors.push(
          `${left.length} records have the same ${what} (${key}):\n${left.map((entry) => `    ${label(entry)}`).join("\n")}`,
        );
      }
    }
    kept = kept.filter((entry) => !out.has(entry));
  };

  pass((entry) => entry.hub.slug, "slug");
  pass((entry) => addressKey(entry.hub.street, entry.hub.city, entry.hub.state), "street address");

  const out = new Set<Entry>();
  for (const seed of kept.filter((entry) => entry.seed)) {
    const twin = kept.find(
      (entry) =>
        !entry.seed &&
        (!entry.hub.street || !seed.hub.street) &&
        entry.hub.state === seed.hub.state &&
        entry.hub.city.toLowerCase() === seed.hub.city.toLowerCase() &&
        operatorWord(entry.hub.operator) === operatorWord(seed.hub.operator),
    );
    if (twin) {
      out.add(seed);
      giveWay(seed, twin, "operator and city, one without a street");
    }
  }
  kept = kept.filter((entry) => !out.has(entry));
  return { kept, inherited, replaced, errors, notices };
}

/**
 * Fills a hub's point: its own, then the geocoder's from its street address,
 * then a reviewed federal record's, then its city's center. Returns a notice
 * when nothing fits or a geocoder point looks wrong.
 */
export function fillPoint(
  hub: Hub,
  input: Pick<BuildInput, "geocode" | "federalPoint" | "cityPoint">,
): string[] {
  const notices: string[] = [];
  if (hub.lat !== null && hub.lng !== null) return notices;
  const set = (point: Point, from: Hub["coordsFrom"]) => {
    hub.lat = Math.round(point.lat * 1e6) / 1e6;
    hub.lng = Math.round(point.lng * 1e6) / 1e6;
    hub.coordsFrom = from;
  };
  const federal =
    hub.federalIds.map(input.federalPoint).find((point): point is Point => point !== null) ?? null;
  const city = input.cityPoint(hub.city, hub.state);

  const key = addressKey(hub.street, hub.city, hub.state);
  const coded = key ? input.geocode[key] : undefined;
  if (coded?.rejected) notices.push(`geocoder match not used: ${coded.rejected}`);
  if (coded && !coded.rejected && coded.lat !== null && coded.lng !== null) {
    const point = { lat: coded.lat, lng: coded.lng };
    set(point, "geocoder");
    const street = (text: string) => addressKey(text.split(",")[0], "", "")?.split(",")[0];
    if (coded.matched && street(coded.matched) !== street(coded.query)) {
      notices.push(`geocoder matched a different street: ${coded.matched}`);
    }
    if (city && distanceMiles(point, city) > FAR_FROM_CITY_MILES) {
      notices.push(
        `geocoder put it ${Math.round(distanceMiles(point, city))} miles from the center of ${hub.city}`,
      );
    }
    if (federal && distanceMiles(point, federal) > FAR_FROM_FEDERAL_MILES) {
      notices.push(
        `geocoder put it ${distanceMiles(point, federal).toFixed(1)} miles from its reviewed federal record`,
      );
    }
    return notices;
  }
  if (key && !coded) notices.push(`address not geocoded yet: run npm run hubs:geocode`);
  if (federal) {
    set(federal, "federal");
    return notices;
  }
  if (city) {
    set(city, "city");
    return notices;
  }
  notices.push(
    `no point: no geocoder match, reviewed federal record or census place for ${hub.city}, ${hub.state}`,
  );
  return notices;
}

/** The whole build: collect, dedupe, apply the review, fill points, validate, sort. */
export function buildHubs(input: BuildInput): BuildOutput {
  const collected = collectRecords(input.files, input.review);
  const errors = [...collected.errors];
  const notices = [...collected.notices];

  const deduped = dedupe(collected.entries, input.review);
  errors.push(...deduped.errors);
  notices.push(...deduped.notices);

  const used = new Set<string>([...collected.dropped, ...deduped.replaced]);
  const hubs: Hub[] = [];
  for (const entry of deduped.kept) {
    const { hub } = entry;
    const key = input.review[hub.slug] ? hub.slug : deduped.inherited.get(hub.slug);
    const decision = key ? input.review[key] : undefined;
    if (key) used.add(key);
    if (decision) {
      hub.federalIds = [...new Set(decision.federalIds ?? [])].sort((a, b) => a - b);
      hub.federalReviewed = decision.federalReviewed ?? hub.federalIds.length > 0;
    }
    for (const notice of fillPoint(hub, input)) notices.push(`${label(entry)}: ${notice}`);
    for (const problem of validateHub(hub)) errors.push(`${label(entry)}: ${problem}`);
    // A seed with a researched twin under another operator name or city would ship beside it unnoticed.
    if (entry.seed)
      notices.push(`${label(entry)}: still the audit seed; its quote is a summary, not the source's words`);
    hubs.push(hub);
  }

  for (const slug of Object.keys(input.review)) {
    if (!used.has(slug)) errors.push(`review.json has an entry for ${slug}, which no record has`);
  }
  hubs.sort(compareHubs);
  errors.push(...findDuplicates(hubs));
  return { hubs, errors, notices };
}
