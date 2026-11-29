/**
 * The front page's list: its filters, the order of its rows, the words in its
 * cells and its opening sentence. Pure, so the server and the browser share it.
 */
import { formatNumber, formatPower } from "../format";
import type { FederalLabel, FederalLabelKind } from "./federal";
import { CONNECTOR_LABEL } from "./labels";
import {
  chargerTotal,
  countHubs,
  hasMegawatt,
  hasPullThrough,
  isAnnounced,
  isAnyTruck,
  isBuilding,
  isOpen,
  type Count,
} from "./stats";
import type { Hub, HubChargers, HubConnector } from "./types";

export type FilterId = "open" | "any-truck" | "megawatt" | "pull-through" | "building" | "announced";

export interface HubFilter {
  id: FilterId;
  label: string;
  keep: (hub: Hub) => boolean;
}

/**
 * One filter is active at a time. The first four are open hubs and the open
 * hubs with one feature; the last two are the hubs not open yet.
 */
export const HUB_FILTERS: readonly HubFilter[] = [
  { id: "open", label: "All open hubs", keep: isOpen },
  { id: "any-truck", label: "Open to any truck", keep: (hub) => isOpen(hub) && isAnyTruck(hub) },
  { id: "megawatt", label: "Megawatt charging", keep: (hub) => isOpen(hub) && hasMegawatt(hub) },
  { id: "pull-through", label: "Pull-through lanes", keep: (hub) => isOpen(hub) && hasPullThrough(hub) },
  { id: "building", label: "Being built", keep: isBuilding },
  { id: "announced", label: "Announced", keep: isAnnounced },
];

export const DEFAULT_FILTER: FilterId = "open";

/** The query parameter that holds the active filter, so a filtered view can be linked. */
export const FILTER_PARAM = "show";

const FILTER_IDS = new Set<string>(HUB_FILTERS.map((filter) => filter.id));

export function isFilterId(value: unknown): value is FilterId {
  return typeof value === "string" && FILTER_IDS.has(value);
}

/** The filter a URL asks for; anything unknown is the default. */
export function parseFilter(value: string | null | undefined): FilterId {
  return isFilterId(value) ? value : DEFAULT_FILTER;
}

/** The front page's address for a filter. The default needs no parameter. */
export function filterHref(id: FilterId): string {
  return id === DEFAULT_FILTER ? "/" : `/?${FILTER_PARAM}=${id}`;
}

/** The filters that keep a hub, in the order they are shown. */
export function filtersOf(hub: Hub): FilterId[] {
  return HUB_FILTERS.filter((filter) => filter.keep(hub)).map((filter) => filter.id);
}

/** How many hubs each filter keeps. */
export function filterCounts(hubs: readonly Hub[]): Record<FilterId, number> {
  return Object.fromEntries(
    HUB_FILTERS.map((filter) => [filter.id, countHubs(hubs, filter.keep).total]),
  ) as Record<FilterId, number>;
}

/** 0 for hubs with a stated count, 1 for chargers listed without one, 2 for none listed. */
function sizeRank(hub: Hub): number {
  const chargers = chargerTotal(hub);
  if (chargers.total > 0) return 0;
  return chargers.stated ? 1 : 2;
}

/**
 * Largest first by stated chargers. Hubs that list chargers without a count
 * come after every counted hub, and hubs that state none come last.
 */
export function compareBySize(a: Hub, b: Hub): number {
  return (
    sizeRank(a) - sizeRank(b) ||
    chargerTotal(b).total - chargerTotal(a).total ||
    hubTitle(a).localeCompare(hubTitle(b))
  );
}

/**
 * The name a hub goes by on the site: its operator and its name, as in
 * "WattEV San Bernardino". A state code the name repeats is dropped, since the
 * place is shown beside it. When the name already starts with the operator, or
 * the operator is a long joint name, the name stands alone.
 */
export function hubTitle(hub: Pick<Hub, "name" | "operator" | "state">): string {
  const name = hub.name
    .replace(new RegExp(`,\\s*${hub.state}\\b`, "g"), "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const operator = hub.operator.trim();
  if (name.toLowerCase().startsWith(operator.toLowerCase())) return name;
  if (operator.split(/\s+/).length > 3) return name;
  return `${operator} ${name}`;
}

const isMegawattConnector = (connector: HubConnector | null) =>
  connector === "MCS" || connector === "Megacharger";

interface Group {
  key: string;
  entries: HubChargers[];
}

function groupChargers(chargers: readonly HubChargers[]): Group[] {
  const groups = new Map<string, HubChargers[]>();
  for (const entry of chargers) {
    const key = isMegawattConnector(entry.connector) ? "megawatt" : (entry.connector ?? "none");
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const all = [...groups].map(([key, entries]) => ({ key, entries }));
  // Megawatt plugs read last: "54 CCS, 6 megawatt".
  return [
    ...all.filter((group) => group.key !== "megawatt"),
    ...all.filter((group) => group.key === "megawatt"),
  ];
}

function groupCount(entries: readonly HubChargers[]): { total: number; partial: boolean } {
  let total = 0;
  let partial = false;
  for (const entry of entries) {
    if (entry.count === null) partial = true;
    else total += entry.count;
  }
  return { total, partial };
}

function groupWords(group: Group): string {
  const { total, partial } = groupCount(group.entries);
  const counted = total > 0;
  const prefix = counted && partial ? "At least " : "";
  if (group.key === "megawatt") {
    return counted ? `${prefix}${formatNumber(total)} megawatt` : "Megawatt, count not stated";
  }
  if (group.key === "none") {
    if (!counted) return "Chargers, count not stated";
    const powers = new Set(group.entries.map((entry) => entry.kw));
    const kw = powers.size === 1 ? [...powers][0] : null;
    const noun = total === 1 && !partial ? "charger" : "chargers";
    return `${prefix}${formatNumber(total)} ${noun}${kw ? ` at ${formatPower(kw)}` : ""}`;
  }
  const label = CONNECTOR_LABEL[group.key as HubConnector];
  return counted ? `${prefix}${formatNumber(total)} ${label}` : `${label}, count not stated`;
}

/**
 * A hub's chargers in a few words for the list: "54 CCS, 6 megawatt",
 * "18 chargers at 350 kW", "Not stated". Pull-through lanes follow when a
 * source gives them: "41 CCS, 12 pull-through".
 */
export function chargerSummary(hub: Pick<Hub, "chargers" | "pullThrough">): string {
  const parts = groupChargers(hub.chargers).map(groupWords);
  if (typeof hub.pullThrough === "number" && hub.pullThrough > 0) {
    parts.push(`${formatNumber(hub.pullThrough)} pull-through`);
  } else if (hub.pullThrough === true) {
    parts.push("pull-through");
  }
  if (parts.length === 0) return "Not stated";
  const text = parts.join(", ");
  return text[0].toUpperCase() + text.slice(1);
}

/** The words the list shows for a federal label: how a record differs, otherwise the label. */
export function federalText(label: Pick<FederalLabel, "kind" | "label" | "detail">): string {
  return label.kind === "differs" && label.detail ? label.detail : label.label;
}

/** Federal records list the hub: a reviewer matched it to records that are in the snapshot. */
export function federalListed(label: Pick<FederalLabel, "federalPorts">): boolean {
  return label.federalPorts !== null;
}

/** What each label means for the color it is shown in. */
export type FederalTone = "ok" | "differs" | "missing" | "unsure";

export function federalTone(kind: FederalLabelKind): FederalTone {
  switch (kind) {
    case "matches":
      return "ok";
    case "differs":
    case "says-planned":
    case "no-truck-mark":
      return "differs";
    case "missing":
      return "missing";
    default:
      return "unsure";
  }
}

/**
 * The front page's sentence: how many hubs are open, how many of them rest on
 * their operators' word and how many on the press, and how many federal records
 * list. `open` counts open hubs; `listed` is how many of those records list.
 */
export function openingSentence(open: Count, listed: number): string {
  const n = open.total;
  if (n === 0) return "No truck charging hub is reported open in the United States yet.";
  const hubs = n === 1 ? "truck charging hub is" : "truck charging hubs are";
  const first =
    open.reported === 0
      ? `${formatNumber(n)} ${hubs} open in the United States, by ${n === 1 ? "its operator's" : "their operators'"} account.`
      : `${formatNumber(n)} ${hubs} reported open in the United States: ${
          open.confirmed === 0
            ? "none by their operators"
            : `${formatNumber(open.confirmed)} by ${open.confirmed === 1 ? "its operator" : "their operators"}`
        }, ${formatNumber(open.reported)} in the press.`;
  const second =
    listed === 0
      ? "Federal records list none of them."
      : listed >= n
        ? n === 1
          ? "Federal records list it."
          : "Federal records list all of them."
        : `Federal records list ${formatNumber(listed)} of them.`;
  return `${first} ${second}`;
}
