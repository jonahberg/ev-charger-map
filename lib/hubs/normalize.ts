/**
 * Turns a researcher's record into the `Hub` shape: trimmed strings, empty
 * strings to null, a two-letter state, the enum spellings the site uses, and a
 * slug. Pure, so the build scripts and the tests share it. Values it cannot
 * map are passed through unchanged for `validateHub` to report.
 */
import { STATE_NAMES } from "../data/labels";
import { HUB_COORDS_FROM, type Hub, type HubChargers, type HubSource } from "./types";

/** Lower case, no accents or punctuation, words joined by hyphens. */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * A hub's stable id: operator, name and city. A name that starts with the
 * operator drops it ("Greenlane" + "Greenlane Center Colton"), and the city is
 * left off when the words before it already hold it.
 */
export function hubSlug(operator: string, name: string, city: string): string {
  const op = slugify(operator);
  let own = slugify(name);
  if (op && (own === op || own.startsWith(`${op}-`))) own = own.slice(op.length).replace(/^-/, "");
  const parts = [op, own].filter(Boolean);
  const place = slugify(city);
  if (place && !`-${parts.join("-")}-`.includes(`-${place}-`)) parts.push(place);
  return parts.join("-");
}

/** Street words written more than one way, to the short form. */
const STREET_WORDS: Record<string, string> = {
  north: "n",
  south: "s",
  east: "e",
  west: "w",
  northeast: "ne",
  northwest: "nw",
  southeast: "se",
  southwest: "sw",
  street: "st",
  avenue: "ave",
  av: "ave",
  boulevard: "blvd",
  drive: "dr",
  road: "rd",
  highway: "hwy",
  lane: "ln",
  parkway: "pkwy",
  court: "ct",
  place: "pl",
  circle: "cir",
  terrace: "ter",
  wy: "way",
  suite: "ste",
};

function addressWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/#/g, " ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * One key per street address, so "1388 South E Street" and "1388 S. E St"
 * meet: lower case, no punctuation, common street words shortened. The build
 * uses it to keep one record per address, and the geocode cache is keyed by it.
 * Null without a street.
 */
export function addressKey(street: string | null, city: string, state: string): string | null {
  if (!street || !street.trim()) return null;
  const line = addressWords(street)
    .map((word) => STREET_WORDS[word] ?? word)
    .join(" ");
  return `${line}, ${addressWords(city).join(" ")}, ${state.trim().toLowerCase()}`;
}

const STATE_CODES = new Set(Object.keys(STATE_NAMES));
const STATE_BY_NAME = new Map(Object.entries(STATE_NAMES).map(([code, name]) => [name.toLowerCase(), code]));

/** "ca", "CA" or "California" to "CA". Anything else comes back trimmed, for the validator to flag. */
export function normalizeState(value: string): string {
  const text = value.trim().replace(/\.$/, "");
  if (STATE_CODES.has(text.toUpperCase())) return text.toUpperCase();
  return STATE_BY_NAME.get(text.toLowerCase().replace(/\s+/g, " ")) ?? text;
}

/** A trimmed string, or null for an empty one. Non-strings pass through for the validator. */
function text(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return value.trim().replace(/\s+/g, " ") || null;
  if (typeof value === "number") return String(value);
  return value as string;
}

function number(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)))
    return Number(value);
  return value as number;
}

/** Lower case with hyphens between words, then any phrase the site spells another way. */
function token(value: unknown, phrases: Record<string, string> = {}): string | null {
  const raw = text(value);
  if (typeof raw !== "string") return raw;
  const lower = raw.toLowerCase();
  return phrases[lower] ?? lower.replace(/[\s_]+/g, "-");
}

const STATUS_PHRASES: Record<string, string> = {
  "being built": "building",
  "under construction": "building",
};

const ACCESS_PHRASES: Record<string, string> = {
  "any truck": "any-truck",
  "by reservation": "reservation",
  "reservation only": "reservation",
  reservations: "reservation",
  "account needed": "account",
  "tesla semi only": "maker-network",
  "maker network": "maker-network",
};

const CONNECTORS: Record<string, string> = {
  ccs: "CCS",
  ccs1: "CCS",
  mcs: "MCS",
  megacharger: "Megacharger",
  nacs: "NACS",
  chademo: "CHAdeMO",
  other: "other",
};

/** The researcher spellings of where a point came from. "address not geocoded" means no point yet. */
const COORDS_FROM: Record<string, Hub["coordsFrom"]> = {
  "operator page": "operator",
  "map link on operator page": "operator",
  "address not geocoded": null,
};

/** null where the source does not name the plug ("unknown" and "not stated" count as that). */
function connector(value: unknown): HubChargers["connector"] {
  const raw = text(value);
  if (raw === null) return null;
  if (typeof raw !== "string") return raw as HubChargers["connector"];
  const lower = raw.toLowerCase();
  if (lower === "unknown" || lower === "not stated") return null;
  return (CONNECTORS[lower] ?? raw) as HubChargers["connector"];
}

function pullThrough(value: unknown): Hub["pullThrough"] {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "yes" || lower === "true") return true;
    if (lower === "no" || lower === "false") return false;
    if (Number.isFinite(Number(lower))) return Number(lower);
  }
  return value as Hub["pullThrough"];
}

function coordsFrom(value: unknown): Hub["coordsFrom"] | string {
  const raw = text(value);
  if (typeof raw !== "string") return raw;
  const lower = raw.toLowerCase();
  if (lower in COORDS_FROM) return COORDS_FROM[lower];
  return lower;
}

function source(value: unknown): HubSource {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    url: text(raw.url) as string,
    publisher: text(raw.publisher) as string,
    kind: token(raw.kind) as HubSource["kind"],
    published: text(raw.published),
    read: text(raw.read) as string,
    supports: text(raw.supports) ?? "",
    quote: text(raw.quote) as string,
  };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface Normalized {
  hub: Hub;
  /** Things changed or ignored on the way, worth a line in the build output. */
  warnings: string[];
}

/**
 * One researcher record as a `Hub`, before the reviewer's decisions and the
 * coordinate fill: `federalIds` empty, `federalReviewed` false, and `checked`
 * the latest date a source was read. A point is kept only with a known origin.
 */
export function normalizeRecord(input: unknown): Normalized {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const warnings: string[] = [];

  const name = text(raw.name) ?? "";
  const operator = text(raw.operator) ?? "";
  const city = text(raw.city) ?? "";
  const state = typeof raw.state === "string" ? normalizeState(raw.state) : ((raw.state ?? "") as string);

  let from = coordsFrom(raw.coordsFrom);
  let lat = number(raw.lat);
  let lng = number(raw.lng);
  const known = from !== null && (HUB_COORDS_FROM as readonly string[]).includes(from as string);
  if ((lat !== null || lng !== null) && !known) {
    warnings.push(
      `coordinates ignored: no known origin (coordsFrom ${JSON.stringify(raw.coordsFrom ?? null)})`,
    );
    lat = null;
    lng = null;
    from = null;
  }
  if (lat === null || lng === null) {
    lat = null;
    lng = null;
    from = null;
  }

  const sources = Array.isArray(raw.sources) ? raw.sources.map(source) : (raw.sources as HubSource[]);
  const reads = Array.isArray(sources)
    ? sources.map((entry) => entry.read).filter((read) => typeof read === "string" && ISO_DAY.test(read))
    : [];

  const chargers = Array.isArray(raw.chargers)
    ? raw.chargers.map((entry) => {
        const item = (entry ?? {}) as Record<string, unknown>;
        return { count: number(item.count), connector: connector(item.connector), kw: number(item.kw) };
      })
    : raw.chargers === undefined || raw.chargers === null
      ? []
      : (raw.chargers as HubChargers[]);

  const hub: Hub = {
    slug: hubSlug(operator, name, city),
    name,
    operator,
    host: text(raw.host),
    street: text(raw.street),
    city,
    state,
    lat,
    lng,
    coordsFrom: from as Hub["coordsFrom"],
    status: token(raw.status, STATUS_PHRASES) as Hub["status"],
    opened: text(raw.opened),
    expected: text(raw.expected),
    access: (token(raw.access, ACCESS_PHRASES) ?? "unknown") as Hub["access"],
    accessNote: text(raw.accessNote),
    chargers,
    pullThrough: pullThrough(raw.pullThrough),
    trailerNote: text(raw.trailerNote),
    sources,
    confidence: token(raw.confidence) as Hub["confidence"],
    federalIds: [],
    federalReviewed: false,
    checked: reads.sort().at(-1) ?? "",
    notes: text(raw.notes),
  };
  return { hub, warnings };
}
