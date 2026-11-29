/**
 * The words a hub page says about one hub. Pure, so each rule has a test in
 * tests/hubs-words.test.ts.
 */
import { STATE_NAMES } from "@/lib/data/labels";
import { formatNumber, formatPower, plural } from "@/lib/format";
import type { FederalRecord } from "@/lib/hubs/federal";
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
 * San Bernardino, California. Open since April 15, 2024."
 */
export function hubSentence(
  hub: Pick<Hub, "operator" | "city" | "state" | "status" | "opened" | "expected">,
): string {
  const place = `${hub.city}, ${STATE_NAMES[hub.state] ?? hub.state}`;
  let status: string = STATUS_LABEL[hub.status];
  if (hub.status === "open" && hub.opened) status += ` since ${formatPartialDate(hub.opened)}`;
  if (hub.status !== "open" && hub.expected) status += `, expected ${hub.expected}`;
  return `${article(hub.operator)} ${hub.operator} hub in ${place}. ${status}.`;
}

export const isMegawatt = (entry: Pick<HubChargers, "connector">) =>
  entry.connector === "MCS" || entry.connector === "Megacharger";

/**
 * One kind of charger in words: "54 CCS at 360 kW", "6 Megachargers at 1.2 MW",
 * "18 chargers at 350 kW", "MCS at 1.2 MW, count not stated".
 */
export function chargerLine(entry: HubChargers): string {
  const count = entry.count;
  const many = count === null || count !== 1;
  let noun: string;
  if (entry.connector === null) noun = many ? "chargers" : "charger";
  else if (entry.connector === "Megacharger") noun = many ? "Megachargers" : "Megacharger";
  else if (entry.connector === "other")
    noun = many ? "chargers with another plug" : "charger with another plug";
  else noun = entry.connector;
  const power = entry.kw ? ` at ${formatPower(entry.kw)}` : "";
  if (count === null) {
    const text = `${noun}${power}, count not stated`;
    return text[0].toUpperCase() + text.slice(1);
  }
  return `${formatNumber(count)} ${noun}${power}`;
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
  HD: "marked for heavy-duty trucks",
  MD: "marked for medium-duty trucks",
  LD: "marked light-duty",
  none: "no vehicle class given",
};

const RECORD_STATUS: Record<FederalRecord["status"], string> = {
  E: "Open",
  P: "Planned",
  T: "Temporarily unavailable",
};

/** What one federal record says: "Open, 24 ports, marked for heavy-duty trucks." */
export function federalRecordLine(record: Pick<FederalRecord, "status" | "ports" | "vehicleClass">): string {
  return `${RECORD_STATUS[record.status]}, ${plural(record.ports, "port")}, ${CLASS_WORDS[record.vehicleClass ?? "none"]}.`;
}
