/**
 * The pure half of the weekly re-check (`scripts/find-leads.ts`): reading a
 * page's text, finding a source's quote in it, telling what changed since the
 * last run, and turning federal records and another organization's list into
 * leads. Nothing here touches the network or the disk, so it is all tested in
 * tests/hubs-leads.test.ts.
 *
 * The script writes data/hubs/research/leads/latest.json (shape: `LeadsFile`).
 * It lives in a subfolder because the hub build reads every top-level .json
 * file in data/hubs/research/ as researcher records. Leads are never records:
 * a person follows each one to the operator's own page first (data/hubs/RECHECK.md).
 */
import { createHash } from "node:crypto";
import { distanceMiles } from "../geo/distance";
import type { Station, Status, VehicleClass } from "../data/types";
import { truckEvidence } from "./evidence";
import { indexStations, recordsNear, POSSIBLE_MATCH_METERS } from "./federal";
import { normalizeState } from "./normalize";
import type { Hub, HubStatus } from "./types";

const METERS_PER_MILE = 1609.344;

// Page text ---------------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  middot: "·",
  bull: "•",
  trade: "™",
  reg: "®",
  copy: "©",
  deg: "°",
  times: "×",
  frac12: "½",
  laquo: "«",
  raquo: "»",
  shy: "",
  zwj: "",
  zwnj: "",
};

/** Turns HTML character references into the characters. Unknown names stay as written. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

/**
 * The words a reader sees on a page: no head, scripts, styles, SVG or
 * comments; tags become spaces; whitespace collapsed. Content a page hides
 * until a click (a "Show more" list) stays in, since it is in the markup.
 */
export function visibleText(html: string): string {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
    .replace(/<(script|style|noscript|template|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(body).replace(/\s+/g, " ").trim();
}

/**
 * Everything in the page's source that could hold its words, scripts
 * included: some sites ship their content as data inside a script and draw it
 * in the browser. JSON string escapes are undone.
 */
export function sourceText(html: string): string {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\[nrt]/g, " ")
    .replace(/\\(["'/\\])/g, "$1");
  return decodeEntities(text);
}

/**
 * A page's text without what changes by the hour and is never a fact on a
 * hub: prices (a truck stop's fuel board), clock times ("Updated at 5:45 PM")
 * and "3 hours ago" stamps. Hash this, so those pages are not flagged every week.
 */
export function stableText(text: string): string {
  return text
    .replace(/\$\s?\d[\d,]*(?:\.\d+)?/g, "$")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]\.?m\b\.?)?/gi, "time")
    .replace(/\b\d+\s+(?:seconds?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago\b/gi, "ago");
}

/** First 16 hex digits of the SHA-256 of a text. */
export function textHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

// Quotes ------------------------------------------------------------------------

/**
 * Text reduced to lower-case letters and digits only. Curly and straight
 * quotes, dashes, bullets, spacing and where a page's tags fall all stop
 * mattering, which is what a quote copied from a rendered page needs.
 */
export function squash(text: string): string {
  return text
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/[^a-z0-9]+/g, "");
}

/** A piece shorter than this, in letters and digits, says too little to look for. */
const MIN_PIECE = 6;

/** A JSON key ("name":), which sits between two values a page shows side by side. */
const JSON_KEY = /"[A-Za-z_$][\w$-]*"\s*:/g;

/**
 * The squashed texts `matchQuote` looks in: the visible text, and the page
 * source twice over, without its JSON keys and with them, since a card's
 * label ("Address") may be a key.
 */
export function haystacks(html: string): { visible: string; source: string } {
  const source = sourceText(html);
  return {
    visible: squash(visibleText(html)),
    source: squash(source.replace(JSON_KEY, " ")) + squash(source),
  };
}

/**
 * The runs of a quote that each have to be on the page. Researchers joined
 * excerpts with "[...]", "..." or "…"; each run is checked on its own, with
 * any quote marks around it dropped.
 */
export function quotePieces(quote: string): string[] {
  return quote
    .split(/\[\s*(?:\.{3}|…)\s*\]|\.{3}|…/)
    .map((piece) =>
      piece
        .trim()
        .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, "")
        .trim(),
    )
    .filter((piece) => squash(piece).length >= MIN_PIECE);
}

export type QuoteStatus = "found" | "partial" | "missing";

export interface QuoteMatch {
  status: QuoteStatus;
  pieces: number;
  /** Pieces found by any of the three tests below. */
  found: number;
  /** Pieces found only in the page's source (data inside a script), not in its visible text. */
  inSourceOnly: number;
  /**
   * Pieces whose words are all on the page, but only as runs in another order:
   * a quote that joins a card to its "View details" panel, as WattEV's do.
   */
  assembled: number;
  /** Words in the quote's pieces. */
  words: number;
  /**
   * Words the page still holds, in runs (see `coveredWords`). Watched from week
   * to week, so a quote that never matched whole (words only a browser draws)
   * still shows when the page loses some of it.
   */
  wordsFound: number;
  /** The pieces not found, each cut to 120 characters. */
  missing: string[];
}

const cut = (text: string, length = 120) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

const wordsOf = (piece: string) => piece.split(/\s+/).map(squash).filter(Boolean);

/**
 * How many of a piece's words lie in runs of at least `MIN_PIECE` characters
 * that the page holds. A changed number breaks its run, since a number alone
 * is too short to count.
 */
function coveredWords(words: readonly string[], haystack: string): number {
  let covered = 0;
  let start = 0;
  while (start < words.length) {
    let run = "";
    let taken = 0;
    for (let end = start; end < words.length; end += 1) {
      const next = run + words[end];
      if (!haystack.includes(next)) break;
      run = next;
      if (run.length >= MIN_PIECE) taken = end - start + 1;
    }
    covered += taken;
    start += Math.max(taken, 1);
  }
  return covered;
}

/**
 * Whether a page still carries a quote, piece by piece: in the visible text,
 * then anywhere in the page source, then as runs in another order. Pass the
 * texts already squashed (see `haystacks`).
 */
export function matchQuote(quote: string, visible: string, source = ""): QuoteMatch {
  const pieces = quotePieces(quote);
  if (pieces.length === 0) {
    // A quote of a few characters only: look for it whole.
    const whole = squash(quote);
    const found = whole.length > 0 && (visible.includes(whole) || source.includes(whole));
    return {
      status: found ? "found" : "missing",
      pieces: 1,
      found: found ? 1 : 0,
      inSourceOnly: 0,
      assembled: 0,
      words: 1,
      wordsFound: found ? 1 : 0,
      missing: found ? [] : [cut(quote)],
    };
  }
  let found = 0;
  let inSourceOnly = 0;
  let assembled = 0;
  let words = 0;
  let wordsFound = 0;
  const missing: string[] = [];
  for (const piece of pieces) {
    const key = squash(piece);
    const list = wordsOf(piece);
    words += list.length;
    if (visible.includes(key) || source.includes(key)) {
      found += 1;
      wordsFound += list.length;
      if (!visible.includes(key)) inSourceOnly += 1;
      continue;
    }
    const covered = coveredWords(list, source || visible);
    wordsFound += covered;
    if (covered === list.length) {
      found += 1;
      assembled += 1;
    } else missing.push(cut(piece));
  }
  const status: QuoteStatus = found === pieces.length ? "found" : found > 0 ? "partial" : "missing";
  return { status, pieces: pieces.length, found, inSourceOnly, assembled, words, wordsFound, missing };
}

// Fetch outcomes ----------------------------------------------------------------

export type PageOutcome = "read" | "could-not-read" | "skipped";

export interface FetchResult {
  /** HTTP status, or null when no answer came (timeout, network error). */
  status: number | null;
  contentType: string | null;
  /** The response body as text; empty when there was none. */
  body: string;
  /** Why no answer came: "timed out after 20 s", "network error: ...". */
  error: string | null;
}

/**
 * Phrases of a bot wall or challenge page, as several services word them. A
 * bare "captcha" is not one: newsletter forms on real pages carry it.
 */
const CHALLENGE =
  /just a moment\.\.\.|attention required|access denied|verify you are (a )?human|are you a robot|enable javascript and cookies|request unsuccessful|pardon our interruption|checking your browser|unusual traffic from your|you have been blocked|complete the security check/i;

/** A page whose visible text is shorter than this is drawn by scripts, or is a wall. */
export const MIN_PAGE_CHARS = 200;
/** A challenge page is short; a real page that happens to use one of the phrases is not. */
const CHALLENGE_MAX_CHARS = 1500;

/**
 * Whether a fetched page can be read, and why not. Blocked, failed, empty
 * and non-HTML answers are all "could not read": they say nothing about
 * whether the page changed.
 */
export function pageOutcome(
  result: FetchResult,
  text: string,
): { outcome: PageOutcome; reason: string | null } {
  const no = (reason: string) => ({ outcome: "could-not-read" as const, reason });
  if (result.status === null) return no(result.error ?? "no answer");
  if (result.status === 401 || result.status === 403) return no(`blocked (HTTP ${result.status})`);
  if (result.status === 429) return no("rate limited (HTTP 429)");
  if (result.status === 404 || result.status === 410) return no(`not found (HTTP ${result.status})`);
  if (result.status < 200 || result.status >= 300) return no(`HTTP ${result.status}`);
  const type = (result.contentType ?? "").toLowerCase();
  if (type && !/html|xml|text\/plain/.test(type)) return no(`not a web page (${type.split(";")[0].trim()})`);
  if (text.length < CHALLENGE_MAX_CHARS && CHALLENGE.test(text)) return no("a bot wall or challenge page");
  if (text.length < MIN_PAGE_CHARS)
    return no("almost no text without a browser (the page is drawn by scripts)");
  return { outcome: "read", reason: null };
}

// What changed since the last run ----------------------------------------------

export interface QuoteCheck {
  /** The hub's slug. */
  hub: string;
  /** Position of the source in the hub's `sources`. */
  source: number;
  /** `textHash` of the quote, so a reworded quote starts fresh. */
  quoteHash: string;
  status: QuoteStatus | "not checked";
  pieces: number;
  found: number;
  inSourceOnly: number;
  assembled: number;
  words: number;
  wordsFound: number;
  missing: string[];
  /** The latest run that could check it. Carried forward while the page cannot be read. */
  last: { status: QuoteStatus; found: number; wordsFound: number; date: string } | null;
  /** "quote lost" when fewer pieces, or fewer of the quote's words, are on the page than at the last check. */
  flags: string[];
}

export interface PageCheck {
  url: string;
  outcome: PageOutcome;
  /** Why it could not be read or was skipped. */
  reason: string | null;
  httpStatus: number | null;
  /** Where the request ended after redirects, when that is another address. */
  finalUrl: string | null;
  /** `textHash` of the visible text at the last read; carried forward while the page cannot be read. */
  textHash: string | null;
  textChars: number | null;
  /** The run date `textHash` comes from. */
  hashDate: string | null;
  /** "text changed", "stopped loading", "loads again", "quote lost": changes since the previous run. */
  flags: string[];
  quotes: QuoteCheck[];
}

export function quoteKey(check: Pick<QuoteCheck, "hub" | "quoteHash">, url: string): string {
  return `${check.hub}|${url}|${check.quoteHash}`;
}

/**
 * Sets a page's flags against the previous run and carries forward what an
 * unreadable page cannot tell: its last text hash and each quote's last check.
 */
export function comparePage(previous: PageCheck | undefined, current: PageCheck, date: string): PageCheck {
  const flags: string[] = [];
  const page: PageCheck = { ...current };
  if (current.outcome === "read") {
    page.hashDate = date;
    if (previous?.textHash && current.textHash && previous.textHash !== current.textHash)
      flags.push("text changed");
    if (previous?.outcome === "could-not-read") flags.push("loads again");
  } else {
    page.textHash = previous?.textHash ?? null;
    page.textChars = previous?.textChars ?? null;
    page.hashDate = previous?.hashDate ?? null;
    if (current.outcome === "could-not-read" && previous?.outcome === "read") flags.push("stopped loading");
  }

  const before = new Map((previous?.quotes ?? []).map((quote) => [quoteKey(quote, current.url), quote]));
  page.quotes = current.quotes.map((quote) => {
    const old = before.get(quoteKey(quote, current.url));
    const out: QuoteCheck = { ...quote, flags: [] };
    if (quote.status === "not checked") {
      out.last = old?.last ?? null;
      return out;
    }
    out.last = { status: quote.status, found: quote.found, wordsFound: quote.wordsFound, date };
    if (old?.last && (quote.found < old.last.found || quote.wordsFound < old.last.wordsFound))
      out.flags.push("quote lost");
    return out;
  });
  if (page.quotes.some((quote) => quote.flags.includes("quote lost"))) flags.push("quote lost");
  page.flags = flags;
  return page;
}

// Federal records ---------------------------------------------------------------

/** The facts of a reviewed federal record that the weekly check watches. */
export interface TrackedRecord {
  id: number;
  /** Slugs of the hubs that list this id in `federalIds`. */
  hubs: string[];
  /** False when the snapshot no longer has the record. */
  listed: boolean;
  name: string | null;
  status: Status | null;
  ports: number | null;
  maxKw: number | null;
  vehicleClass: VehicleClass;
}

export function trackFederal(
  hubs: readonly Hub[],
  byId: ReadonlyMap<number, Station>,
): Record<string, TrackedRecord> {
  const out: Record<string, TrackedRecord> = {};
  for (const hub of hubs) {
    for (const id of hub.federalIds) {
      const station = byId.get(id);
      const entry = (out[id] ??= {
        id,
        hubs: [],
        listed: Boolean(station),
        name: station?.name ?? null,
        status: station?.status ?? null,
        ports: station?.ports ?? null,
        maxKw: station?.maxKw ?? null,
        vehicleClass: station?.vehicleClass ?? null,
      });
      entry.hubs.push(hub.slug);
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => Number(a) - Number(b)));
}

export interface FederalChange {
  id: number;
  hubs: string[];
  name: string | null;
  /** In words: "status P to E", "ports 24 to 30", "vehicle class none to HD", "no longer listed", "listed again". */
  changes: string[];
}

const STATUS_WORD: Record<Status, string> = { E: "open", P: "planned", T: "temporarily unavailable" };
const classWord = (value: VehicleClass) => value ?? "none";

/**
 * Changes to reviewed federal records since the previous run. On the first
 * run, only a record already missing from the snapshot is a change.
 */
export function federalChanges(
  previous: Record<string, TrackedRecord> | null,
  current: Record<string, TrackedRecord>,
): FederalChange[] {
  const out: FederalChange[] = [];
  for (const record of Object.values(current)) {
    const old = previous?.[record.id];
    const changes: string[] = [];
    if (!old) {
      if (!record.listed) changes.push("not in the federal snapshot");
    } else if (old.listed && !record.listed) changes.push("no longer listed");
    else if (!old.listed && record.listed) changes.push("listed again");
    else if (record.listed) {
      if (old.status !== record.status && old.status && record.status)
        changes.push(`status ${STATUS_WORD[old.status]} to ${STATUS_WORD[record.status]}`);
      if (old.ports !== record.ports) changes.push(`ports ${old.ports} to ${record.ports}`);
      if (old.vehicleClass !== record.vehicleClass)
        changes.push(`vehicle class ${classWord(old.vehicleClass)} to ${classWord(record.vehicleClass)}`);
    }
    if (changes.length) out.push({ id: record.id, hubs: record.hubs, name: record.name, changes });
  }
  return out;
}

export interface FederalLead {
  id: number;
  name: string;
  street: string | null;
  city: string;
  state: string;
  status: Status;
  access: "public" | "private";
  vehicleClass: VehicleClass;
  network: string | null;
  facility: string | null;
  ports: number;
  maxKw: number;
  /** "megawatt port", "truck stop", "truck operator", "truck words in the name", "312 m from <slug>". */
  why: string[];
  /** Not listed in the previous run's leads. */
  new: boolean;
  /** Someone already settled this lead (data/hubs/research/leads/triaged.json). */
  triaged: Triage | null;
}

/** A lead someone settled: when, and what they found, in a sentence. */
export interface Triage {
  date: string;
  note: string;
}

/**
 * data/hubs/research/leads/triaged.json: the leads already settled, so they
 * are not researched again. Federal leads by AFDC id, CALSTART leads by `key`.
 */
export interface TriageLedger {
  note?: string;
  federal: Record<string, Triage>;
  calstart: Record<string, Triage>;
}

/**
 * Federal fast-charging records no hub claims that show a sign of serving
 * trucks (lib/hubs/evidence.ts) or sit within 300 m of a hub's point. A hub
 * placed at its city's center is left out of the distance test.
 */
export function federalLeads(
  stations: readonly Station[],
  hubs: readonly Hub[],
  previousIds: ReadonlySet<number> | null,
  triaged: Readonly<Record<string, Triage>> = {},
): FederalLead[] {
  const claimed = new Set(hubs.flatMap((hub) => hub.federalIds));
  const why = new Map<number, string[]>();
  const add = (id: number, reason: string) => why.set(id, [...(why.get(id) ?? []), reason]);

  for (const station of stations) {
    if (station.ports <= 0 || claimed.has(station.id)) continue;
    const sign = truckEvidence(station);
    if (sign.megawatt) add(station.id, "megawatt port");
    if (sign.truckStop) add(station.id, "truck stop");
    if (sign.truckOperator) add(station.id, "truck operator");
    if (sign.truckName) add(station.id, "truck words in the name");
  }
  const index = indexStations(stations, hubs);
  for (const hub of hubs) {
    if (hub.lat === null || hub.lng === null || hub.coordsFrom === null || hub.coordsFrom === "city")
      continue;
    const point = { lat: hub.lat, lng: hub.lng };
    for (const station of recordsNear(index, point, POSSIBLE_MATCH_METERS)) {
      add(station.id, `${Math.round(distanceMiles(point, station) * METERS_PER_MILE)} m from ${hub.slug}`);
    }
  }

  return [...why.entries()]
    .map(([id, reasons]) => {
      const station = index.byId.get(id)!;
      return {
        id,
        name: station.name,
        street: station.street,
        city: station.city,
        state: station.state,
        status: station.status,
        access: station.access,
        vehicleClass: station.vehicleClass,
        network: station.network,
        facility: station.facility,
        ports: station.ports,
        maxKw: station.maxKw,
        why: reasons,
        new: previousIds !== null && !previousIds.has(id),
        triaged: triaged[String(id)] ?? null,
      };
    })
    .sort((a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city) || a.id - b.id);
}

// Another organization's list ----------------------------------------------------

/** One site from another organization's list, in that list's own words. */
export interface OtherSite {
  name: string;
  operator: string | null;
  city: string | null;
  state: string | null;
  /** As the list gives it, e.g. "Open", "In Development". */
  status: string | null;
  /** As the list gives it, e.g. "Public", "Shared". */
  access: string | null;
  lat: number | null;
  lng: number | null;
}

/** A record the build leaves out, with the reviewer's reason, so a lead that matches it is not researched twice. */
export interface DroppedRecord {
  slug: string;
  name: string;
  operator: string;
  host: string | null;
  city: string;
  state: string;
  reason: string;
}

export interface OtherLead extends OtherSite {
  /** Name, city and state, folded: the same site in next week's list has the same key. */
  key: string;
  /** The closest hub with a real point, in km. */
  nearestHub: { slug: string; km: number } | null;
  /** A record the build already drops that this lead matches by name, or by operator and city. */
  alreadyDropped: { slug: string; reason: string } | null;
  new: boolean;
  /** Someone already settled this lead (data/hubs/research/leads/triaged.json). */
  triaged: Triage | null;
}

/** Lower case, no accents, words of letters and digits separated by one space. */
export function fold(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The first word of an operator's name that says who it is: "Terawatt Infrastructure" and "Terawatt" meet. */
export function operatorWord(text: string | null | undefined): string {
  return (
    fold(text)
      .split(" ")
      .find((word) => word && word !== "the") ?? ""
  );
}

export const NEAR_HUB_KM = 1;

interface Comparable {
  name: string;
  operator: string;
  host: string | null;
  city: string;
  state: string;
}

/** Whether a place's name stands as whole words in a text: "Rialto" in "Terawatt - Rialto". */
function names(text: string | null, place: string | null): boolean {
  const words = fold(place);
  return words.length > 0 && ` ${fold(text)} `.includes(` ${words} `);
}

/**
 * Same name, or the same operator (or host) in the same state and place: the
 * same city, or a city one names in its own name, since lists file a site
 * under different towns ("Terawatt - Rialto" under Bloomington).
 */
function sameSite(site: OtherSite, record: Comparable): boolean {
  if (fold(site.name) && fold(site.name) === fold(record.name)) return true;
  if (site.state && normalizeState(site.state) !== record.state) return false;
  const samePlace =
    (site.city !== null && fold(site.city) === fold(record.city)) ||
    names(site.name, record.city) ||
    names(record.name, site.city);
  if (!samePlace) return false;
  const theirs = new Set([operatorWord(site.operator), operatorWord(site.name)].filter(Boolean));
  return [operatorWord(record.operator), operatorWord(record.host)].some((word) => word && theirs.has(word));
}

export function siteKey(site: Pick<OtherSite, "name" | "city" | "state">): string {
  return [fold(site.name), fold(site.city), fold(site.state)].join("|");
}

/**
 * Sites on another organization's list that the hub list has no sign of:
 * not within 1 km of a hub's real point, not sharing a hub's name, and not
 * the same operator in the same city. Leads only: none of their facts may
 * enter the list without the operator's own source.
 */
export function otherListLeads(
  sites: readonly OtherSite[],
  hubs: readonly Hub[],
  dropped: readonly DroppedRecord[],
  previousKeys: ReadonlySet<string> | null,
  triaged: Readonly<Record<string, Triage>> = {},
): OtherLead[] {
  const placed = hubs.filter(
    (hub) => hub.lat !== null && hub.lng !== null && hub.coordsFrom !== null && hub.coordsFrom !== "city",
  );
  const out: OtherLead[] = [];
  for (const site of sites) {
    let nearest: { slug: string; km: number } | null = null;
    if (site.lat !== null && site.lng !== null) {
      for (const hub of placed) {
        const km =
          distanceMiles({ lat: site.lat, lng: site.lng }, { lat: hub.lat!, lng: hub.lng! }) * 1.609344;
        if (!nearest || km < nearest.km) nearest = { slug: hub.slug, km: Math.round(km * 10) / 10 };
      }
    }
    if (nearest && nearest.km <= NEAR_HUB_KM) continue;
    if (hubs.some((hub) => sameSite(site, hub))) continue;
    const drop = dropped.find((record) => sameSite(site, record)) ?? null;
    const key = siteKey(site);
    out.push({
      ...site,
      key,
      nearestHub: nearest,
      alreadyDropped: drop ? { slug: drop.slug, reason: drop.reason } : null,
      new: previousKeys !== null && !previousKeys.has(key),
      triaged: triaged[key] ?? null,
    });
  }
  return out.sort(
    (a, b) =>
      (a.state ?? "").localeCompare(b.state ?? "") ||
      (a.city ?? "").localeCompare(b.city ?? "") ||
      a.name.localeCompare(b.name),
  );
}

// Stale records -----------------------------------------------------------------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function lastDay(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * The last day of the period an operator's `expected` words name, YYYY-MM-DD,
 * or null when they name no year. Where the words name several periods
 * ("operations by 2029 (construction 2027)") the latest one counts, so a
 * date is only called passed once every period it names is over.
 */
export function expectedBy(text: string | null): string | null {
  if (!text) return null;
  let rest = ` ${text.toLowerCase()} `;
  const ends: string[] = [];
  const take = (pattern: RegExp, end: (match: RegExpExecArray) => string | null) => {
    rest = rest.replace(pattern, (...args) => {
      const match = args.slice(0, -2) as unknown as RegExpExecArray;
      const value = end(match);
      if (value) ends.push(value);
      return " ";
    });
  };
  const year = (value: string) => Number(value);

  const month = (value: string) => (Number(value) >= 1 && Number(value) <= 12 ? Number(value) : null);
  take(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (m) => (month(m[2]) ? `${m[1]}-${m[2]}-${m[3]}` : null));
  take(/\b(20\d{2})-(\d{2})\b/g, (m) => (month(m[2]) ? lastDay(year(m[1]), month(m[2])!) : null));
  take(/\bq([1-4])\s*(?:of\s+)?(20\d{2})\b/g, (m) => lastDay(year(m[2]), Number(m[1]) * 3));
  take(/\b(20\d{2})\s*q([1-4])\b/g, (m) => lastDay(year(m[1]), Number(m[2]) * 3));
  take(/\b(?:h1|first half(?: of)?|1st half(?: of)?)\s*(20\d{2})\b/g, (m) => `${m[1]}-06-30`);
  take(/\b(?:h2|second half(?: of)?|2nd half(?: of)?)\s*(20\d{2})\b/g, (m) => `${m[1]}-12-31`);
  take(new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\.?\\s+(?:(\\d{1,2}),?\\s+)?(20\\d{2})\\b`, "g"), (m) => {
    const end = lastDay(year(m[3]), MONTHS.indexOf(m[1]) + 1);
    return m[2] ? `${end.slice(0, 8)}${m[2].padStart(2, "0")}` : end;
  });
  take(/\bearly[\s-]+(20\d{2})\b/g, (m) => `${m[1]}-04-30`);
  take(/\b(?:mid|middle of)[\s-]*(20\d{2})\b/g, (m) => `${m[1]}-08-31`);
  take(/\bspring\s+(?:of\s+)?(20\d{2})\b/g, (m) => `${m[1]}-06-20`);
  take(/\bsummer\s+(?:of\s+)?(20\d{2})\b/g, (m) => `${m[1]}-09-22`);
  take(/\b(?:fall|autumn)\s+(?:of\s+)?(20\d{2})\b/g, (m) => `${m[1]}-12-20`);
  take(/\bwinter\s+(?:of\s+)?(20\d{2})\b/g, (m) => `${year(m[1]) + 1}-03-20`);
  take(/\b(20\d{2})\b/g, (m) => `${m[1]}-12-31`);
  return ends.length ? ends.sort().at(-1)! : null;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export const STALE_AFTER_DAYS = 60;

export interface StaleHub {
  slug: string;
  name: string;
  status: HubStatus;
  expected: string | null;
  checked: string;
  /** "expected date passed (Q1 2027 ended 2027-03-31)", "expected date not understood", "newest source read 75 days ago". */
  why: string[];
}

/**
 * Hubs being built or announced whose expected opening has passed (or whose
 * words for it name no year), and hubs whose newest source is older than 60
 * days. `today` is YYYY-MM-DD.
 */
export function staleHubs(hubs: readonly Hub[], today: string, days = STALE_AFTER_DAYS): StaleHub[] {
  const out: StaleHub[] = [];
  for (const hub of hubs) {
    const why: string[] = [];
    if (hub.status !== "open" && hub.expected) {
      const end = expectedBy(hub.expected);
      if (end === null) why.push("expected date not understood");
      else if (end < today) why.push(`expected date passed (${hub.expected} ended ${end})`);
    }
    const age = hub.checked ? daysBetween(hub.checked, today) : Infinity;
    if (age > days)
      why.push(`newest source read ${Number.isFinite(age) ? `${age} days ago` : "on no stated date"}`);
    if (why.length)
      out.push({
        slug: hub.slug,
        name: hub.name,
        status: hub.status,
        expected: hub.expected,
        checked: hub.checked,
        why,
      });
  }
  return out;
}

// The file ----------------------------------------------------------------------

export interface LeadsFile {
  /** When the run finished, ISO. */
  generated: string;
  /** The run's date, YYYY-MM-DD, US Pacific. */
  date: string;
  /** The date of the run this one was compared with, or null for the first run. */
  comparedWith: string | null;
  note: string;
  sources: {
    pages: PageCheck[];
  };
  federal: {
    snapshot: { date: string; from: "storage" | "seed" };
    /** Every reviewed federal record (a hub's `federalIds`), keyed by id. */
    tracked: Record<string, TrackedRecord>;
    changes: FederalChange[];
    leads: FederalLead[];
  };
  otherLists: {
    name: string;
    url: string;
    outcome: "read" | "could-not-read";
    reason: string | null;
    /** Electric sites the list holds. */
    sites: number | null;
    leads: OtherLead[];
  }[];
  stale: StaleHub[];
}

/** The counts the script prints and the pull request repeats. */
export function leadCounts(file: LeadsFile) {
  const pages = file.sources.pages;
  const quotes = pages.flatMap((page) => page.quotes);
  const flagged = (flag: string) => pages.filter((page) => page.flags.includes(flag)).length;
  return {
    pages: pages.length,
    read: pages.filter((page) => page.outcome === "read").length,
    couldNotRead: pages.filter((page) => page.outcome === "could-not-read").length,
    skipped: pages.filter((page) => page.outcome === "skipped").length,
    quotes: quotes.length,
    quotesFound: quotes.filter((quote) => quote.status === "found").length,
    /** Found whole, but with a piece only in the page's data or only in another order. */
    quotesFoundLoosely: quotes.filter(
      (quote) => quote.status === "found" && (quote.inSourceOnly > 0 || quote.assembled > 0),
    ).length,
    quotesPartial: quotes.filter((quote) => quote.status === "partial").length,
    quotesMissing: quotes.filter((quote) => quote.status === "missing").length,
    quotesNotChecked: quotes.filter((quote) => quote.status === "not checked").length,
    textChanged: flagged("text changed"),
    quoteLost: flagged("quote lost"),
    stoppedLoading: flagged("stopped loading"),
    loadsAgain: flagged("loads again"),
    federalTracked: Object.keys(file.federal.tracked).length,
    federalChanges: file.federal.changes.length,
    federalLeads: file.federal.leads.length,
    federalLeadsNew: file.federal.leads.filter((lead) => lead.new).length,
    /** Not yet settled in triaged.json. */
    federalLeadsOpen: file.federal.leads.filter((lead) => !lead.triaged).length,
    otherLeads: file.otherLists.reduce((sum, list) => sum + list.leads.length, 0),
    otherLeadsNew: file.otherLists.reduce(
      (sum, list) => sum + list.leads.filter((lead) => lead.new).length,
      0,
    ),
    otherLeadsDropped: file.otherLists.reduce(
      (sum, list) => sum + list.leads.filter((lead) => lead.alreadyDropped).length,
      0,
    ),
    /** Neither settled in triaged.json nor matching a dropped record. */
    otherLeadsOpen: file.otherLists.reduce(
      (sum, list) => sum + list.leads.filter((lead) => !lead.triaged && !lead.alreadyDropped).length,
      0,
    ),
    stale: file.stale.length,
  };
}
