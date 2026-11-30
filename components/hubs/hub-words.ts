/**
 * The words a hub page says about one hub. Pure, so each rule has a test in
 * tests/hubs-words.test.ts.
 */
import { STATE_NAMES } from "@/lib/data/labels";
import { formatNumber, formatPartialDate, formatPower, plural } from "@/lib/format";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import type { Hub, HubChargers } from "@/lib/hubs/types";

export { formatPartialDate };

/** "a" or "an" before a word, by its first letter. */
export function article(word: string): "A" | "An" {
  return /^[aeiou]/i.test(word.trim()) ? "An" : "A";
}

/**
 * The hub page's sentence: operator, place and status, as in "A WattEV hub in
 * San Bernardino, California, open since April 15, 2024." A hub not open yet
 * says its status and, when the operator gives one, its expected date; when
 * the operator gives none, `federalExpected` (the date its reviewed federal
 * record gives, in words) follows, marked: "A WattEV hub in Gustine,
 * California, announced. Federal record: expected December 1, 2026."
 *
 * A reported hub says so up front: "A Tesla hub in Conley, Georgia,
 * reported open since November 2026; no current operator page confirms it is
 * open." The words hold whether its sources are the press alone or include
 * an old word from the operator, as at Electric Island, whose 2021 opening
 * release nothing current repeats.
 */
export function hubSentence(
  hub: Pick<Hub, "operator" | "city" | "state" | "status" | "opened" | "expected" | "confidence">,
  federalExpected: string | null = null,
): string {
  const lead = `${article(hub.operator)} ${hub.operator} hub in ${hub.city}, ${STATE_NAMES[hub.state] ?? hub.state}`;
  const reported = hub.confidence === "reported";
  const unconfirmed = reported ? "; no current operator page confirms it." : ".";
  if (hub.status === "open") {
    const notSaid = reported ? "; no current operator page confirms it is open." : ".";
    const open = reported ? "reported open" : "open";
    return hub.opened
      ? `${lead}, ${open} since ${formatPartialDate(hub.opened)}${notSaid}`
      : `${lead}, ${reported ? "reported open" : "now open"}${notSaid}`;
  }
  const status = `${reported ? "reported as " : ""}${STATUS_LABEL[hub.status].toLowerCase()}`;
  if (hub.expected) return `${lead}, ${status}, expected ${hub.expected}${unconfirmed}`;
  if (federalExpected) {
    return `${lead}, ${status}${unconfirmed} ${FEDERAL_MARK}: expected ${federalExpected}.`;
  }
  return `${lead}, ${status}${unconfirmed}`;
}

export { isMegawatt } from "@/lib/hubs/chargers";

/** A word the method page defines, by its anchor there (`/method#ccs`). */
export type Term = "megawatt" | "ccs" | "mcs" | "pull-through" | "reported";

export const termHref = (term: Term) => `/method#${term}`;

/** One kind of charger in parts, so a page can link the plug's name: count, plug, power, and "count not stated". */
export interface ChargerParts {
  /** "54", or null when no count is stated. */
  count: string | null;
  /** "CCS", "Megachargers", "chargers". */
  noun: string;
  /** The term the noun is, when the method page defines it. */
  term: Term | null;
  /** " at 360 kW", or "". */
  power: string;
}

export function chargerParts(entry: HubChargers): ChargerParts {
  const count = entry.count;
  const many = count === null || count !== 1;
  let noun: string;
  if (entry.connector === null) noun = many ? "chargers" : "charger";
  else if (entry.connector === "Megacharger") noun = many ? "Megachargers" : "Megacharger";
  else if (entry.connector === "other")
    noun = many ? "chargers with another plug" : "charger with another plug";
  else noun = entry.connector;
  const term: Term | null = entry.connector === "CCS" ? "ccs" : entry.connector === "MCS" ? "mcs" : null;
  return {
    count: count === null ? null : formatNumber(count),
    noun,
    term,
    power: entry.kw ? ` at ${formatPower(entry.kw)}` : "",
  };
}

/**
 * One kind of charger in words: "54 CCS at 360 kW", "6 Megachargers at 1.2 MW",
 * "18 chargers at 350 kW", "MCS at 1.2 MW, count not stated".
 */
export function chargerLine(entry: HubChargers): string {
  const { count, noun, power } = chargerParts(entry);
  if (count === null) {
    const text = `${noun}${power}, count not stated`;
    return text[0].toUpperCase() + text.slice(1);
  }
  return `${count} ${noun}${power}`;
}

/** What a source says about pull-through lanes, or null when none says. */
export function pullThroughText(pullThrough: Hub["pullThrough"]): string | null {
  if (pullThrough === null) return null;
  if (pullThrough === false) return "No pull-through lanes";
  if (pullThrough === true) return "Pull-through lanes, count not stated";
  return plural(pullThrough, "pull-through lane");
}

/**
 * A link that opens the hub in a maps app: by street address when there is
 * one, then by its own point, then by its city.
 */
export function mapsUrl(hub: Pick<Hub, "street" | "city" | "state" | "lat" | "lng" | "coordsFrom">): string {
  const query =
    hub.street !== null
      ? `${hub.street}, ${hub.city}, ${hub.state}`
      : hub.lat !== null && hub.lng !== null && hub.coordsFrom !== "city"
        ? `${hub.lat},${hub.lng}`
        : `${hub.city}, ${hub.state}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
