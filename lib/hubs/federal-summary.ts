/**
 * The figures and rows on /federal-records: how the open hubs appear in
 * federal station records, and two facts about the records themselves. Pure;
 * the cached read that feeds the page is in app/federal-records/data.ts.
 */
import { STATUS_LABEL } from "../data/labels";
import type { Station, VehicleClass } from "../data/types";
import { formatNumber, plural } from "../format";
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

/**
 * "23 truck charging hubs are reported open. The federal station locator
 * lists 9 of them, and shows 2 of those as still planned."
 */
export function federalLede(check: OpenHubCheck): string {
  const hubs =
    check.open === 1
      ? "1 truck charging hub is reported open."
      : `${formatNumber(check.open)} truck charging hubs are reported open.`;
  if (check.open === 0) return hubs;
  if (check.listed === 0) {
    return `${hubs} The federal station locator ${check.open === 1 ? "does not list it" : "lists none of them"}.`;
  }
  const lists = check.open === 1 ? "lists it" : `lists ${formatNumber(check.listed)} of them`;
  if (check.saysPlanned === 0) return `${hubs} The federal station locator ${lists}.`;
  const planned =
    check.listed === 1
      ? "shows it as still planned"
      : check.saysPlanned === check.listed
        ? "shows all of those as still planned"
        : `shows ${formatNumber(check.saysPlanned)} of those as still planned`;
  return `${hubs} The federal station locator ${lists}, and ${planned}.`;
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

/** "medium-duty marks come from 5 networks with 10 or more sites that mark at least 80% of them": the whole rule. */
export function blanketLine(marks: MediumDutyMarks, rule: BlanketRule = BLANKET_RULE): string {
  const share = `${Math.round(rule.minShare * 100)}%`;
  const sites = `${formatNumber(rule.minSites)} or more sites`;
  const count = marks.networks.length;
  const networks =
    count === 1
      ? `1 network with ${sites} that marks`
      : `${formatNumber(count)} networks with ${sites} that mark`;
  return `medium-duty marks come from ${networks} at least ${share} of them`;
}

// Hub by hub -----------------------------------------------------------------------

export interface FederalRow {
  slug: string;
  name: string;
  operator: string;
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

const CLASS_WORDS: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "marked heavy-duty",
  MD: "marked medium-duty",
  LD: "marked light-duty",
  none: "no vehicle class",
};

const classWords = (vehicleClass: VehicleClass) => CLASS_WORDS[vehicleClass ?? "none"];

/** "Open, 50 ports, marked heavy-duty". */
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

function locator(label: FederalLabel): FederalRow["locator"] {
  if (label.kind === "missing") return { href: NEW_STATION_URL, text: "Add it", id: null };
  if (label.kind === "not-checked") return null;
  const first = label.records[0];
  return first ? { href: stationUrl(first.id), text: "View record", id: first.id } : null;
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
      operator: hub.operator,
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
