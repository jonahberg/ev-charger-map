/**
 * The words a hub page says about one hub. Pure, so each rule has a test in
 * tests/hubs-words.test.ts.
 */
import { STATE_NAMES } from "@/lib/data/labels";
import { formatNumber, formatPartialDate, formatPower, plural } from "@/lib/format";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";

import type { Hub, HubChargers } from "@/lib/hubs/types";

export { formatPartialDate };

/** Keep the location, operator and precision of the source date when a hub is shared. */
export function hubSentence(
  hub: Pick<Hub, "operator" | "city" | "state" | "status" | "opened" | "expected" | "confidence">,
  federalExpected: string | null = null,
): string {
  const city = hub.city + ", " + (STATE_NAMES[hub.state] ?? hub.state);
  const subject = "The " + hub.operator + " hub in " + city;
  const reported = hub.confidence === "reported";
  const caution = reported ? " No current confirmation from the operator or host." : "";
  if (hub.status === "open") {
    if (!hub.opened) return subject + (reported ? ", is reported open." : ", is open.") + caution;
    const when = (hub.opened.length === 10 ? "on " : "in ") + formatPartialDate(hub.opened);
    return subject + (reported ? ", reportedly opened " : ", opened ") + when + "." + caution;
  }
  const status =
    hub.status === "building"
      ? subject + (reported ? ", is reportedly under construction." : ", is under construction.")
      : reported
        ? subject + ", has been announced, according to reports."
        : hub.operator + " has announced a hub in " + city + ".";
  if (hub.expected) return status + " Expected opening: " + hub.expected + "." + caution;
  if (federalExpected) return status + " " + FEDERAL_MARK + ": expected " + federalExpected + "." + caution;
  return status + caution;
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
