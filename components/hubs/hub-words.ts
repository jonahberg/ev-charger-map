/**
 * The words a hub page says about one hub. Pure, so each rule has a test in
 * tests/hubs-words.test.ts.
 */
import { STATE_NAMES } from "@/lib/data/labels";
import { formatNumber, formatPower, plural } from "@/lib/format";
import type { FederalRecord } from "@/lib/hubs/federal";
import type { FederalDetail } from "@/lib/hubs/federal-detail";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import type { Hub, HubChargers } from "@/lib/hubs/types";

const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2024-04-15" -> "April 15, 2024", "2024-05" -> "May 2024", "2026" -> "2026". */
export function formatPartialDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!month) return String(year);
  if (!day) return `${LONG_MONTHS[month - 1]} ${year}`;
  return `${LONG_MONTHS[month - 1]} ${day}, ${year}`;
}

/** "a" or "an" before a word, by its first letter. */
export function article(word: string): "A" | "An" {
  return /^[aeiou]/i.test(word.trim()) ? "An" : "A";
}

/**
 * The hub page's sentence: operator, place and status, as in "A WattEV hub in
 * San Bernardino, California, open since April 15, 2024." A hub not open yet
 * says its status and, when the operator gives one, its expected date.
 */
export function hubSentence(
  hub: Pick<Hub, "operator" | "city" | "state" | "status" | "opened" | "expected">,
): string {
  const lead = `${article(hub.operator)} ${hub.operator} hub in ${hub.city}, ${STATE_NAMES[hub.state] ?? hub.state}`;
  if (hub.status === "open") {
    return hub.opened ? `${lead}, open since ${formatPartialDate(hub.opened)}.` : `${lead}, now open.`;
  }
  const status = STATUS_LABEL[hub.status].toLowerCase();
  return hub.expected ? `${lead}, ${status}, expected ${hub.expected}.` : `${lead}, ${status}.`;
}

export const isMegawatt = (entry: Pick<HubChargers, "connector">) =>
  entry.connector === "MCS" || entry.connector === "Megacharger";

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

/** One station on the federal Station Locator. */
export function afdcStationUrl(id: number): string {
  return `https://afdc.energy.gov/stations/#/station/${id}`;
}

/** The locator's form to report a change to one station record. */
export function afdcChangeUrl(id: number): string {
  return `https://afdc.energy.gov/stations/#/station/${id}/edit`;
}

/** The locator's form to add a station it does not list. */
export const AFDC_NEW_STATION_URL = "https://afdc.energy.gov/stations/#/station/new";

const CLASS_WORDS: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "Marked for heavy-duty trucks",
  MD: "Marked for medium-duty trucks",
  LD: "Marked light-duty",
  none: "No vehicle class given",
};

const RECORD_STATUS: Record<FederalRecord["status"], string> = {
  E: "Open",
  P: "Planned",
  T: "Temporarily unavailable",
};

/**
 * What a federal record says besides its chargers: "Open. Marked for
 * heavy-duty trucks." or "Planned, expected December 1, 2024. Marked for
 * heavy-duty trucks."
 */
export function federalRecordLine(
  record: Pick<FederalDetail, "status" | "expected" | "vehicleClass">,
): string {
  const status =
    record.status === "P" && record.expected
      ? `${RECORD_STATUS.P}, expected ${formatPartialDate(record.expected)}`
      : RECORD_STATUS[record.status];
  return `${status}. ${CLASS_WORDS[record.vehicleClass ?? "none"]}.`;
}

/** "1 port", for a record whose ports carry two plugs each. */
export const portWords = (ports: number) => plural(ports, "port");
