/**
 * The front page's list: its filters, the order of its rows, the words in its
 * cells and its opening sentence. Pure, so the server and the browser share it.
 */
import { formatNumber, formatPower } from "../format";
import {
  hasMegawattAnyMake,
  isMegawattConnector,
  offeredChargers,
  teslaOnlyChargers,
  topPowerWords,
} from "./chargers";
import { ACCESS_LABEL, CONNECTOR_LABEL } from "./labels";
import {
  chargerTotal,
  countHubs,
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
  // Megawatt charging a truck of any make may use: not Tesla's own plugs, which are for the Tesla Semi only.
  { id: "megawatt", label: "Megawatt, any make", keep: (hub) => isOpen(hub) && hasMegawattAnyMake(hub) },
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

interface Group {
  key: string;
  entries: HubChargers[];
}

function groupChargers(chargers: readonly HubChargers[]): Group[] {
  const groups = new Map<string, HubChargers[]>();
  for (const entry of chargers) {
    const key = entry.connector ?? "none";
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const all = [...groups].map(([key, entries]) => ({ key, entries }));
  // Keep MCS and proprietary Tesla plugs distinct. List both after the slower connectors.
  const fast = (group: Group) => isMegawattConnector(group.entries[0].connector);
  return [...all.filter((group) => !fast(group)), ...all.filter(fast)];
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

/** The one power every entry of a group states, or null. */
function groupPower(group: Group): number | null {
  const powers = new Set(group.entries.map((entry) => entry.kw));
  const kw = powers.size === 1 ? [...powers][0] : null;
  return kw ? kw : null;
}

/**
 * One kind of charger in words. Plugs not named always give their one power
 * ("18 chargers at 350 kW"); with `withPower`, for a hub where not every kind
 * states a power and the list says no "up to", every kind does.
 */
function groupWords(group: Group, withPower: boolean): string {
  const { total, partial } = groupCount(group.entries);
  const counted = total > 0;
  const prefix = counted && partial ? "At least " : "";
  const kw = groupPower(group);
  const at = kw && (withPower || group.key === "none") ? ` at ${formatPower(kw)}` : "";
  if (group.key === "Megacharger") {
    const noun = total === 1 && !partial ? "Megacharger" : "Megachargers";
    return counted ? `${prefix}${formatNumber(total)} ${noun}${at}` : `${noun}${at}, count not stated`;
  }
  if (group.key === "none") {
    if (!counted) return "Chargers, count not stated";
    const noun = total === 1 && !partial ? "charger" : "chargers";
    return `${prefix}${formatNumber(total)} ${noun}${at}`;
  }
  const label = CONNECTOR_LABEL[group.key as HubConnector];
  return counted ? `${prefix}${formatNumber(total)} ${label}${at}` : `${label}${at}, count not stated`;
}

/**
 * A source must explicitly tie every listed MCS dispenser to a single unit of
 * the stated power. Equal ratings or a site's aggregate capacity aren't enough.
 */
export function sharedMcsPower(hub: Pick<Hub, "chargers"> & Partial<Pick<Hub, "sources">>): number | null {
  const entries = hub.chargers.filter((entry) => entry.connector === "MCS");
  const { total, partial } = groupCount(entries);
  const kw = entries[0]?.kw;
  if (!kw || partial || total < 2 || !entries.every((entry) => entry.kw === kw)) return null;
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const powerUnit =
    /\b(?:a|one)\s+([\d,]+)\s*kW\s+(?:[\w-]+\s+)?power unit connected to (\w+) (?:[\w-]+ ){0,4}MCS dispensers\b/i;
  return hub.sources?.some(({ quote }) => {
    const match = quote.match(powerUnit);
    if (!match || Number(match[1].replaceAll(",", "")) !== kw) return false;
    return Number(match[2]) === total || match[2].toLowerCase() === words[total];
  })
    ? kw
    : null;
}

/**
 * A hub's chargers in a few words for the list: "54 CCS, 6 MCS, up to
 * 1.2 MW", "18 chargers at 350 kW", "Not stated". The top power follows the
 * chargers when a source states one, and pull-through lanes when a source
 * gives them: "41 CCS, up to 400 kW, 12 pull-through". It says only the
 * chargers the hub's access applies to; `teslaOnlyLine` names the rest.
 *
 * The top power follows one rule with the route table (`topPowerWords`): "up
 * to" only when every kind of charger states its power. Otherwise it says
 * what is stated and no more: "44 CCS at 360 kW, 2 MCS", "76 chargers,
 * 72 at 400 kW".
 */
export function chargerSummary(
  hub: Pick<Hub, "access" | "chargers" | "pullThrough"> & Partial<Pick<Hub, "sources">>,
): string {
  const offered = offeredChargers(hub);
  const top = topPowerWords(offered);
  const groups = groupChargers(offered);
  const shared = sharedMcsPower(hub);
  const { total, partial } = groupCount(offered);
  // If only some plug types are known, lead with the full count. Otherwise
  // the unnamed group can look like a total that includes the named plugs.
  const mixed =
    !partial &&
    groups.length > 1 &&
    groups.some((group) => group.key === "none" && group.entries.every((entry) => entry.kw === null));
  const parts = groups
    .filter((group) => !mixed || group.key !== "none")
    .map((group) =>
      shared && group.key === "MCS"
        ? `${formatNumber(groupCount(group.entries).total)} MCS sharing ${formatPower(shared)}`
        : groupWords(group, top !== null && !top.complete),
    );
  if (mixed) parts[0] = `${formatNumber(total)} chargers, including ${parts[0]}`;
  if (top && (!shared || offered.some((entry) => (entry.kw ?? 0) > shared))) {
    const said = top.complete ? top.words : top.words.replace(/^.* at /, "");
    // "18 chargers at 350 kW" already says it.
    if (!parts.some((part) => part.endsWith(` at ${said}`)))
      parts.push(top.complete ? `up to ${top.words}` : top.words);
  }
  if (typeof hub.pullThrough === "number" && hub.pullThrough > 0) {
    parts.push(`${formatNumber(hub.pullThrough)} pull-through`);
  } else if (hub.pullThrough === true) {
    parts.push("pull-through");
  }
  // A hub whose only stated chargers are for the Tesla Semi says so in `teslaOnlyLine` alone.
  if (parts.length === 0) return teslaOnlyChargers(hub).length ? "" : "Not stated";
  const text = parts.join(", ");
  return text[0].toUpperCase() + text.slice(1);
}

/**
 * The chargers at a hub that only a Tesla Semi may use although the hub's
 * access says more, in a few words: "2 Megachargers for Tesla Semi only".
 * Null when there are none, as at a hub whose access already says Tesla Semi only.
 */
export function teslaOnlyLine(hub: Pick<Hub, "access" | "chargers">): string | null {
  const entries = teslaOnlyChargers(hub);
  if (entries.length === 0) return null;
  const { total, partial } = groupCount(entries);
  const who = `for ${ACCESS_LABEL["maker-network"]}`;
  if (total === 0) return `Megachargers ${who}, count not stated`;
  const noun = total === 1 && !partial ? "Megacharger" : "Megachargers";
  return `${partial ? "At least " : ""}${formatNumber(total)} ${noun} ${who}`;
}

/**
 * The front page's sentence: how many hubs are open, and how many of them are
 * confirmed by their operators or hosts and how many reported by others.
 * "Reported" means one thing on every page: a hub whose open status rests on
 * others' reports (the press, a utility, a public record), with nothing
 * current from its operator or host to confirm it.
 */
export function openingSentence(open: Count): string {
  const n = open.total;
  if (n === 0) return "No truck charging hub is open in the United States yet.";
  const hubs = n === 1 ? "truck charging hub is" : "truck charging hubs are";
  const confirmed =
    open.confirmed === 0
      ? "none confirmed by an operator or host"
      : `${formatNumber(open.confirmed)} confirmed by ${open.confirmed === 1 ? "its operator or host" : "their operators or hosts"}`;
  return open.reported === 0
    ? `${formatNumber(n)} ${hubs} open in the United States, ${n === 1 ? "confirmed by its operator or host" : "each confirmed by its operator or host"}.`
    : `${formatNumber(n)} ${hubs} open in the United States: ${confirmed}, ${formatNumber(open.reported)} reported by others.`;
}
