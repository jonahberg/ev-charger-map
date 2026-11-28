import { STATE_NAMES } from "./labels";
import type { Station } from "./types";

/**
 * Per-state counts. "States" here means the 50 states, the District of
 * Columbia and Puerto Rico: every place the federal data files sites under,
 * so the rows add up to the national totals.
 */

/** Codes that are not one of the 50 states. */
const NOT_STATES = new Set(["DC", "PR"]);

/** Every state code the site knows, sorted by name. */
export const STATE_CODES: string[] = Object.keys(STATE_NAMES).sort((a, b) =>
  STATE_NAMES[a].localeCompare(STATE_NAMES[b]),
);

/** True for the 50 states, false for DC and Puerto Rico. */
export function isState(code: string): boolean {
  return code in STATE_NAMES && !NOT_STATES.has(code);
}

export function stateName(code: string): string {
  return STATE_NAMES[code] ?? code;
}

/** The name as running text uses it: "DC" for the District of Columbia. */
export function shortName(code: string): string {
  return code === "DC" ? "DC" : stateName(code);
}

/** "CA" -> "ca", the form used in URLs. */
export function stateSlug(code: string): string {
  return code.toLowerCase();
}

/** "ca" -> "CA", or null when the slug is not a known state. */
export function codeFromSlug(slug: string): string | null {
  if (!/^[a-z]{2}$/.test(slug)) return null;
  const code = slug.toUpperCase();
  return code in STATE_NAMES ? code : null;
}

export interface StateRow {
  code: string;
  name: string;
  slug: string;
  /** Open public sites with fast charging, any vehicle class. */
  open: number;
  /** Open public sites the record marks for medium-duty trucks. */
  md: number;
  /** Open public sites the record marks for heavy-duty trucks. */
  hd: number;
  plannedMd: number;
  plannedHd: number;
  /** Fast ports at open public sites marked for medium- or heavy-duty trucks. */
  truckPorts: number;
  /** Fast ports at open public heavy-duty sites. */
  hdPorts: number;
  /** Fast ports at open public medium-duty sites. */
  mdPorts: number;
}

/** One row per state, DC and Puerto Rico, in name order. Private sites are left out. */
export function stateRows(stations: Iterable<Station>): StateRow[] {
  const rows = new Map<string, StateRow>(
    STATE_CODES.map((code) => [
      code,
      {
        code,
        name: STATE_NAMES[code],
        slug: stateSlug(code),
        open: 0,
        md: 0,
        hd: 0,
        plannedMd: 0,
        plannedHd: 0,
        truckPorts: 0,
        hdPorts: 0,
        mdPorts: 0,
      },
    ]),
  );
  for (const station of stations) {
    if (station.access !== "public") continue;
    const row = rows.get(station.state);
    if (!row) continue;
    if (station.status === "E") {
      row.open += 1;
      if (station.vehicleClass === "HD") {
        row.hd += 1;
        row.hdPorts += station.ports;
        row.truckPorts += station.ports;
      } else if (station.vehicleClass === "MD") {
        row.md += 1;
        row.mdPorts += station.ports;
        row.truckPorts += station.ports;
      }
    } else if (station.status === "P") {
      if (station.vehicleClass === "HD") row.plannedHd += 1;
      else if (station.vehicleClass === "MD") row.plannedMd += 1;
    }
  }
  return [...rows.values()];
}

export type RankKey = "open" | "md" | "hd" | "truckPorts";

export interface Rank {
  /** 1 = most. States with the same count share a rank. */
  rank: number;
  tied: boolean;
  of: number;
}

/** Where a state stands on one count. Null when its count is zero, since a rank among zeros says nothing. */
export function rankOf(rows: StateRow[], key: RankKey, code: string): Rank | null {
  const row = rows.find((candidate) => candidate.code === code);
  if (!row || row[key] === 0) return null;
  const value = row[key];
  const ahead = rows.filter((candidate) => candidate[key] > value).length;
  const level = rows.filter((candidate) => candidate[key] === value).length;
  return { rank: ahead + 1, tied: level > 1, of: rows.length };
}

/** 1 -> "1st", 22 -> "22nd". */
export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  const suffix = ["th", "st", "nd", "rd"][value % 10] ?? "th";
  return `${value}${suffix}`;
}

/** "3rd of 52" or "tied for 3rd of 52". */
export function rankText(rank: Rank): string {
  return `${rank.tied ? "tied for " : ""}${ordinal(rank.rank)} of ${rank.of}`;
}

const EARTH_MILES = 3958.8;

/** Great-circle distance in miles between two [lng, lat] points. */
export function distanceMiles(a: [number, number], b: [number, number]): number {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLng = (b[0] - a[0]) * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Sites ranked by straight-line distance to the nearest point of a state's
 * outline (its border or coast), closest first. `outline` is the outline's
 * vertices as [lng, lat]; they sit a few hundred meters apart, which is far
 * finer than the rounding these distances are shown with.
 */
export function nearestToOutline<T extends { lng: number; lat: number }>(
  outline: [number, number][],
  sites: T[],
  limit: number,
): { site: T; miles: number }[] {
  if (outline.length === 0) return [];
  return sites
    .map((site) => {
      let miles = Infinity;
      for (const vertex of outline) {
        const next = distanceMiles(vertex, [site.lng, site.lat]);
        if (next < miles) miles = next;
      }
      return { site, miles };
    })
    .sort((a, b) => a.miles - b.miles)
    .slice(0, limit);
}

/** Distance for display: "about 40 miles", rounded to 5 miles under 100 and 10 miles above. */
export function aboutMiles(miles: number): string {
  if (miles < 5) return "less than 5 miles";
  const step = miles < 100 ? 5 : 10;
  const rounded = Math.round(miles / step) * step;
  return `about ${new Intl.NumberFormat("en-US").format(rounded)} miles`;
}

const count = (value: number) => new Intl.NumberFormat("en-US").format(value);

/** The opening sentences of a state's page, written from its counts. */
export function stateLede(row: StateRow): string {
  if (row.open === 0) {
    return `${shortName(row.code)} has no open public fast-charging site on record.`;
  }
  const sites = `${count(row.open)} open public fast-charging ${row.open === 1 ? "site" : "sites"}`;
  let marked: string;
  if (row.md === 0 && row.hd === 0) {
    marked =
      row.open === 1
        ? "Federal records do not mark it for medium- or heavy-duty trucks."
        : "Federal records mark none of them for medium- or heavy-duty trucks.";
  } else if (row.hd === 0) {
    marked = `Federal records mark ${count(row.md)} for medium-duty trucks and none for heavy-duty.`;
  } else if (row.md === 0) {
    marked = `Federal records mark ${count(row.hd)} for heavy-duty trucks and none for medium-duty.`;
  } else {
    marked = `Federal records mark ${count(row.md)} for medium-duty trucks and ${count(row.hd)} for heavy-duty.`;
  }
  const planned = row.plannedMd + row.plannedHd;
  const more = planned
    ? ` ${count(planned)} more ${planned === 1 ? "site" : "sites"} marked for trucks ${planned === 1 ? "is" : "are"} planned.`
    : "";
  return `${shortName(row.code)} has ${sites}. ${marked}${more}`;
}
