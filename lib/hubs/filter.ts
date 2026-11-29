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

export type FilterId = "open" | "any-truck" | "megawatt" | "pull-through" | "building" | "announced" | "all";

export interface HubFilter {
  id: FilterId;
  label: string;
  keep: (hub: Hub) => boolean;
}

/**
 * One filter is active at a time. The first four are open hubs and the open
 * hubs with one feature; the next two are the hubs not open yet, and the last
 * is every hub, whatever its status.
 */
export const HUB_FILTERS: readonly HubFilter[] = [
  { id: "open", label: "All open hubs", keep: isOpen },
  { id: "any-truck", label: "Open to any truck", keep: (hub) => isOpen(hub) && isAnyTruck(hub) },
  { id: "megawatt", label: "Megawatt charging", keep: (hub) => isOpen(hub) && hasMegawatt(hub) },
  { id: "pull-through", label: "Pull-through lanes", keep: (hub) => isOpen(hub) && hasPullThrough(hub) },
  { id: "building", label: "Being built", keep: isBuilding },
  { id: "announced", label: "Announced", keep: isAnnounced },
  { id: "all", label: "Every hub", keep: () => true },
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

/**
 * 0 for hubs with a stated count, 1 for chargers listed without one, 2 for a
 * hub whose sources state none but whose federal record lists some, 3 for
 * none at all. With the count the rank is ordered by.
 */
function size(hub: Hub, federal: (hub: Hub) => number): { rank: number; count: number } {
  const chargers = chargerTotal(hub);
  if (chargers.total > 0) return { rank: 0, count: chargers.total };
  if (chargers.stated) return { rank: 1, count: 0 };
  const listed = federal(hub);
  return listed > 0 ? { rank: 2, count: listed } : { rank: 3, count: 0 };
}

/**
 * Largest first by stated chargers. Hubs that list chargers without a count
 * come after every counted hub, then hubs whose sources state none but whose
 * federal record the list shows in their place (`federal` gives that count, 0
 * for none), largest first, and hubs that state none come last.
 */
export function compareBySize(a: Hub, b: Hub, federal: (hub: Hub) => number = () => 0): number {
  const first = size(a, federal);
  const second = size(b, federal);
  return first.rank - second.rank || second.count - first.count || a.name.localeCompare(b.name);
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
 * A hub's chargers in a few words for the list: "54 CCS, 6 megawatt, up to
 * 1.2 MW", "18 chargers at 350 kW", "Not stated". The top power follows the
 * chargers when a source states one, and pull-through lanes when a source
 * gives them: "41 CCS, up to 400 kW, 12 pull-through".
 */
export function chargerSummary(hub: Pick<Hub, "chargers" | "pullThrough">): string {
  const parts = groupChargers(hub.chargers).map(groupWords);
  // The top power is known only when every kind of charger states one: "2 megawatt" with no power
  // beside "44 CCS at 360 kW" is not "up to 360 kW".
  const powers = hub.chargers.map((entry) => entry.kw);
  if (powers.length && powers.every((kw) => !!kw)) {
    const top = formatPower(Math.max(...(powers as number[])));
    // "18 chargers at 350 kW" already says it.
    if (!parts.some((part) => part.endsWith(` at ${top}`))) parts.push(`up to ${top}`);
  }
  if (typeof hub.pullThrough === "number" && hub.pullThrough > 0) {
    parts.push(`${formatNumber(hub.pullThrough)} pull-through`);
  } else if (hub.pullThrough === true) {
    parts.push("pull-through");
  }
  if (parts.length === 0) return "Not stated";
  const text = parts.join(", ");
  return text[0].toUpperCase() + text.slice(1);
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
 * The front page's sentence: how many hubs are open, how many of them are
 * confirmed by their operators or hosts and how many reported by others, and
 * how many federal records list. "Reported" means one thing on every page: a
 * hub whose open status rests on others' reports (the press, a utility, a
 * public record), not the operator's or host's own word. `open` counts open hubs; `listed` is how
 * many of those records list.
 */
export function openingSentence(open: Count, listed: number): string {
  const n = open.total;
  if (n === 0) return "No truck charging hub is open in the United States yet.";
  const hubs = n === 1 ? "truck charging hub is" : "truck charging hubs are";
  const confirmed =
    open.confirmed === 0
      ? "none confirmed by an operator or host"
      : `${formatNumber(open.confirmed)} confirmed by ${open.confirmed === 1 ? "its operator or host" : "their operators or hosts"}`;
  const first =
    open.reported === 0
      ? `${formatNumber(n)} ${hubs} open in the United States, ${n === 1 ? "confirmed by its operator or host" : "each confirmed by its operator or host"}.`
      : `${formatNumber(n)} ${hubs} open in the United States: ${confirmed}, ${formatNumber(open.reported)} reported by others.`;
  const second =
    listed === 0
      ? n === 1
        ? "Federal records do not list it."
        : "Federal records list none of them."
      : listed >= n
        ? n === 1
          ? "Federal records list it."
          : "Federal records list all of them."
        : `Federal records list ${formatNumber(listed)} of them.`;
  return `${first} ${second}`;
}
