/**
 * The figures and rows on /federal-records: how the open hubs appear in
 * federal station records, and two facts about the records themselves. Pure;
 * the cached read that feeds the page is in app/federal-records/data.ts.
 */
import { STATUS_LABEL } from "../data/labels";
import type { Station, VehicleClass } from "../data/types";
import { formatNumber, plural } from "../format";
import { isMarkedForTrucks, truckEvidence, type TruckEvidence } from "./evidence";
import type { FederalLabel, FederalLabelKind, FederalRecord } from "./federal";
import { chargerTotal, isOpen } from "./stats";
import type { Hub } from "./types";

/** The federal locator's page for one station record. */
export function stationUrl(id: number): string {
  return `https://afdc.energy.gov/stations/#/station/${id}`;
}

/** The federal locator's form for a station it does not list. */
export const NEW_STATION_URL = "https://afdc.energy.gov/stations/#/station/new";

/** Labels that mean a reviewer found the hub's record in the snapshot. */
export const LISTED_KINDS: readonly FederalLabelKind[] = [
  "matches",
  "differs",
  "says-planned",
  "no-truck-mark",
];

/** The order the filters and rows on /federal-records follow: the biggest gaps first. */
export const KIND_ORDER: readonly FederalLabelKind[] = [
  "missing",
  "says-planned",
  "differs",
  "no-truck-mark",
  "matches",
  "possible-match",
  "not-checked",
];

export interface OpenHubCheck {
  /** Open hubs on the list. */
  open: number;
  /** Open hubs a reviewer found in the federal records. */
  listed: number;
  /** Open hubs whose every federal record says planned. */
  saysPlanned: number;
  /** Open hubs by label. The counts add up to `open`. */
  byKind: Record<FederalLabelKind, number>;
}

/**
 * The opening of /federal-records: how many open hubs the federal station
 * locator lists, and how many of those it still shows as planned. 30 words or fewer.
 */
export function federalOpening(check: Pick<OpenHubCheck, "open" | "listed" | "saysPlanned">): string {
  const { open, listed, saysPlanned } = check;
  if (open === 0)
    return "No hub on the list is open yet, so there is nothing to check against federal records.";
  const of = `${formatNumber(listed)} of the ${formatNumber(open)} open hubs`;
  if (listed === 0) return `The federal station locator lists none of the ${formatNumber(open)} open hubs.`;
  const lists = listed === open ? `all ${formatNumber(open)} open hubs` : of;
  const planned =
    saysPlanned === 0
      ? "shows none of them as still planned"
      : saysPlanned === listed
        ? `shows ${listed === 1 ? "it" : "all of them"} as still planned`
        : `shows ${formatNumber(saysPlanned)} of those as still planned`;
  return `The federal station locator lists ${lists} and ${planned}.`;
}

/** How the open hubs appear in federal records. A hub without a label counts as not yet checked. */
export function openHubCheck(hubs: readonly Hub[], labels: Record<string, FederalLabel>): OpenHubCheck {
  const byKind = Object.fromEntries(KIND_ORDER.map((kind) => [kind, 0])) as Record<FederalLabelKind, number>;
  let open = 0;
  for (const hub of hubs) {
    if (!isOpen(hub)) continue;
    open += 1;
    byKind[labels[hub.slug]?.kind ?? "not-checked"] += 1;
  }
  const listed = LISTED_KINDS.reduce((sum, kind) => sum + byKind[kind], 0);
  return { open, listed, saysPlanned: byKind["says-planned"], byKind };
}

// Medium-duty marks ------------------------------------------------------------

/**
 * A network "marks nearly all of its own sites" medium-duty when it has at
 * least `minSites` open public fast-charging records and at least `minShare`
 * of them carry the medium-duty mark. Sites with no network, and AFDC's
 * Non-Networked code, are not a network.
 */
export const BLANKET_RULE = { minSites: 10, minShare: 0.8 } as const;

export interface BlanketRule {
  minSites: number;
  minShare: number;
}

export interface BlanketNetwork {
  /** AFDC network code. */
  code: string;
  /** Open public fast-charging records on the network. */
  sites: number;
  /** Of those, the ones marked medium-duty. */
  marked: number;
}

export interface MediumDutyMarks {
  /** Open public fast-charging records marked medium-duty. */
  marked: number;
  /** Of those, the ones on networks that meet the rule. */
  fromBlanket: number;
  /** The networks that meet the rule, most marks first. */
  networks: BlanketNetwork[];
}

const NOT_A_NETWORK = new Set(["Non-Networked"]);

const isOpenPublic = (station: Station) => station.access === "public" && station.status === "E";

/** Where the medium-duty marks on open public records come from. */
export function mediumDutyMarks(
  stations: readonly Station[],
  rule: BlanketRule = BLANKET_RULE,
): MediumDutyMarks {
  const byNetwork = new Map<string, BlanketNetwork>();
  let marked = 0;
  for (const station of stations) {
    if (!isOpenPublic(station)) continue;
    const isMarked = station.vehicleClass === "MD";
    if (isMarked) marked += 1;
    const code = station.network;
    if (code === null || NOT_A_NETWORK.has(code)) continue;
    const network = byNetwork.get(code) ?? { code, sites: 0, marked: 0 };
    network.sites += 1;
    if (isMarked) network.marked += 1;
    byNetwork.set(code, network);
  }
  const networks = [...byNetwork.values()]
    .filter((network) => network.sites >= rule.minSites && network.marked / network.sites >= rule.minShare)
    .sort((a, b) => b.marked - a.marked || a.code.localeCompare(b.code));
  return { marked, fromBlanket: networks.reduce((sum, network) => sum + network.marked, 0), networks };
}

/** The rule behind "nearly all", as the figure's one line of small print: 16 words or fewer. */
export function blanketRule(rule: BlanketRule = BLANKET_RULE): string {
  return `A network counts at ${formatNumber(rule.minSites)} or more open public sites, ${Math.round(rule.minShare * 100)}% of them medium-duty.`;
}

// Sites listed for trucks that show a sign of it ----------------------------------

/** The four signs, in the words the page and /method use. */
export const SIGN_WORDS: Record<Exclude<keyof TruckEvidence, "any">, string> = {
  megawatt: "a megawatt charger",
  truckStop: "a truck stop",
  truckOperator: "a truck charging operator",
  truckName: "truck words in the name",
};

/** The figure's small print: the four signs, 16 words or fewer. */
/** The same four, short enough for one line of small print under the figure. */
const SIGN_SHORT: Record<keyof typeof SIGN_WORDS, string> = {
  megawatt: "megawatt charger",
  truckStop: "truck stop",
  truckOperator: "truck charging operator",
  truckName: "truck words in name",
};

export const SIGNS_NOTE = `Signs: ${Object.values(SIGN_SHORT).join(", ")}.`;

export interface SignedSite {
  id: number;
  name: string;
  city: string;
  state: string;
  /** The signs it shows, in SIGN_WORDS order and words. */
  signs: string[];
}

/**
 * The open public sites whose federal record lists them for medium- or
 * heavy-duty trucks and that show at least one sign of serving trucks, by
 * state, city and name.
 */
export function signedSites(stations: readonly Station[]): SignedSite[] {
  const sites: SignedSite[] = [];
  for (const station of stations) {
    if (!isMarkedForTrucks(station)) continue;
    const evidence = truckEvidence(station);
    if (!evidence.any) continue;
    const signs = (Object.keys(SIGN_WORDS) as (keyof typeof SIGN_WORDS)[])
      .filter((key) => evidence[key])
      .map((key) => SIGN_WORDS[key]);
    sites.push({ id: station.id, name: station.name, city: station.city, state: station.state, signs });
  }
  return sites.sort(
    (a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city) || a.name.localeCompare(b.name),
  );
}

// Hub by hub -----------------------------------------------------------------------

export interface FederalRow {
  slug: string;
  name: string;
  city: string;
  state: string;
  /** The hub's own charger count, in words, or null when no source gives one. */
  chargers: string | null;
  kind: FederalLabelKind;
  label: string;
  /** How it differs, e.g. "Lists 24 ports". */
  detail: string | null;
  /** What the federal record says, in words, or null when there is none to show. */
  record: string | null;
  /** Where to see the record, or to add a missing one, on the federal locator. */
  locator: { href: string; text: string; id: number | null } | null;
}

/** "54 chargers", "at least 6 chargers", "chargers not counted", or null when no source lists any. */
export function chargerWords(hub: Hub): string | null {
  const { total, partial, stated } = chargerTotal(hub);
  if (!stated) return null;
  if (partial) return total > 0 ? `at least ${plural(total, "charger")}` : "chargers not counted";
  return plural(total, "charger");
}

/** The vehicle-class field in plain words: the largest vehicle that fits. */
const CLASS_WORDS: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "fits heavy trucks",
  MD: "fits medium trucks",
  LD: "fits light vehicles only",
  none: "vehicle size not given",
};

const classWords = (vehicleClass: VehicleClass) => CLASS_WORDS[vehicleClass ?? "none"];

/** "Open, 50 ports, fits heavy trucks". */
export function recordWords(record: FederalRecord): string {
  return `${STATUS_LABEL[record.status]}, ${plural(record.ports, "port")}, ${classWords(record.vehicleClass)}`;
}

function recordText(label: FederalLabel): string | null {
  if (label.kind === "not-checked") return null;
  if (label.kind === "missing") return label.detail ?? "No record found";
  if (label.kind === "possible-match") {
    const nearest = label.records[0];
    if (!nearest) return null;
    const away = nearest.meters === null ? "" : `${formatNumber(nearest.meters)} m away, `;
    return `${away}${recordWords(nearest)}`;
  }
  return label.records.map(recordWords).join("; ") || null;
}

/** Link words that say what the link does. */
export const LOCATOR_TEXT = {
  record: "See the federal record",
  nearby: "See the nearby record",
  missing: "Tell the locator it is missing",
} as const;

function locator(label: FederalLabel): FederalRow["locator"] {
  if (label.kind === "missing") return { href: NEW_STATION_URL, text: LOCATOR_TEXT.missing, id: null };
  if (label.kind === "not-checked") return null;
  const first = label.records[0];
  if (!first) return null;
  const text = label.kind === "possible-match" ? LOCATOR_TEXT.nearby : LOCATOR_TEXT.record;
  return { href: stationUrl(first.id), text, id: first.id };
}

const NOT_CHECKED: FederalLabel = {
  kind: "not-checked",
  label: "Not yet checked",
  detail: null,
  records: [],
  federalPorts: null,
};

/** One row per open hub, the biggest gaps first, then in the list's own order. */
export function federalRows(hubs: readonly Hub[], labels: Record<string, FederalLabel>): FederalRow[] {
  const rank = (kind: FederalLabelKind) => KIND_ORDER.indexOf(kind);
  return hubs
    .map((hub, order) => ({ hub, order, label: labels[hub.slug] ?? NOT_CHECKED }))
    .filter(({ hub }) => isOpen(hub))
    .sort((a, b) => rank(a.label.kind) - rank(b.label.kind) || a.order - b.order)
    .map(({ hub, label }) => ({
      slug: hub.slug,
      name: hub.name,
      city: hub.city,
      state: hub.state,
      chargers: chargerWords(hub),
      kind: label.kind,
      label: label.label,
      detail: label.kind === "missing" ? null : label.detail,
      record: recordText(label),
      locator: locator(label),
    }));
}
