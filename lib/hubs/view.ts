/**
 * What the front page shows: one status filter (`show`), a state, an
 * operator and a place to be near, all in the URL so a view can be linked.
 * Pure, so the browser narrows the list with the same rules the API's query
 * parameters follow (see `apiParams`, and tests/hubs-view.test.ts, which
 * checks the two keep the same hubs).
 */
import { STATE_NAMES } from "../data/labels";
import { distanceMiles, type LatLng } from "../geo/distance";
import { DEFAULT_FILTER, FILTER_PARAM, HUB_FILTERS, isFilterId, type FilterId } from "./filter";
import { NEAR_MILES, isPlaceSlug, type NearPlace } from "./places";
import { HUB_STATUSES } from "./types";

export const STATE_PARAM = "state";
export const OPERATOR_PARAM = "operator";
export const NEAR_PARAM = "near";

export interface HubView {
  /** The status filter the URL names, or null when it names none. */
  show: FilterId | null;
  /** A two-letter state code, upper case. */
  state: string | null;
  /** An operator's name as the URL gives it; it matches in any case. */
  operator: string | null;
  /** A place slug, such as "los-angeles-ca". */
  near: string | null;
}

export const EMPTY_VIEW: HubView = { show: null, state: null, operator: null, near: null };

/** Reads a view from a URL's query. Unknown values are dropped; state and place are read in any case. */
export function parseView(params: { get(name: string): string | null }): HubView {
  const show = params.get(FILTER_PARAM);
  const state = params.get(STATE_PARAM)?.trim().toUpperCase() ?? "";
  const operator = params.get(OPERATOR_PARAM)?.trim() ?? "";
  const near = params.get(NEAR_PARAM)?.trim().toLowerCase() ?? "";
  return {
    show: isFilterId(show) ? show : null,
    state: STATE_NAMES[state] ? state : null,
    operator: operator ? operator.slice(0, 100) : null,
    near: isPlaceSlug(near) ? near : null,
  };
}

/** The front page's address for a view. The default filter needs no parameter. */
export function viewHref(view: HubView): string {
  const params = new URLSearchParams();
  if (view.show && view.show !== DEFAULT_FILTER) params.set(FILTER_PARAM, view.show);
  if (view.state) params.set(STATE_PARAM, view.state);
  if (view.operator) params.set(OPERATOR_PARAM, view.operator);
  if (view.near) params.set(NEAR_PARAM, view.near);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

/** What the view needs to know about one hub. */
export interface ViewItem {
  /** The status filters that keep it (`filtersOf`). */
  filters: readonly FilterId[];
  state: string;
  operator: string;
  /** Its map point; a hub placed at its city's center counts by that point. */
  point: LatLng | null;
}

/** The narrowing a view applies besides its status filter, with its place found. */
export interface Scope {
  state: string | null;
  operator: string | null;
  place: NearPlace | null;
}

export const sameOperator = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Straight-line miles from a place to a hub's point, or null when it is not within NEAR_MILES. */
export function nearMiles(place: LatLng, point: LatLng | null): number | null {
  if (!point) return null;
  const miles = distanceMiles(place, point);
  return miles <= NEAR_MILES ? miles : null;
}

type Dimension = "state" | "operator";

function inScope(item: ViewItem, scope: Scope, skip?: Dimension): boolean {
  if (skip !== "state" && scope.state && item.state !== scope.state) return false;
  if (skip !== "operator" && scope.operator && !sameOperator(item.operator, scope.operator)) return false;
  if (scope.place && nearMiles(scope.place, item.point) === null) return false;
  return true;
}

export interface Placed<T> {
  item: T;
  /** Miles from the view's place, when it has one. */
  miles: number | null;
}

/**
 * The items a scope keeps, in their own order, or nearest first when it names
 * a place. Pass `show` to keep only the items that status filter keeps.
 */
export function narrow<T extends ViewItem>(items: readonly T[], scope: Scope, show?: FilterId): Placed<T>[] {
  const kept = items
    .filter((item) => inScope(item, scope) && (!show || item.filters.includes(show)))
    .map((item) => ({ item, miles: scope.place ? nearMiles(scope.place, item.point) : null }));
  if (!scope.place) return kept;
  return kept
    .map((entry, order) => ({ entry, order }))
    .sort((a, b) => (a.entry.miles ?? 0) - (b.entry.miles ?? 0) || a.order - b.order)
    .map(({ entry }) => entry);
}

/** How many items in the scope each status filter keeps. */
export function showCounts(items: readonly ViewItem[], scope: Scope): Record<FilterId, number> {
  const counts = Object.fromEntries(HUB_FILTERS.map((filter) => [filter.id, 0])) as Record<FilterId, number>;
  for (const item of items) {
    if (!inScope(item, scope)) continue;
    for (const id of item.filters) counts[id] += 1;
  }
  return counts;
}

/**
 * The filter a view shows: the one the URL names, otherwise the default. A
 * view that names none and whose default keeps no hub (a state with no open
 * hub yet) shows the first filter that keeps one.
 */
export function activeShow(view: HubView, counts: Record<FilterId, number>): FilterId {
  if (view.show) return view.show;
  if (counts[DEFAULT_FILTER] > 0) return DEFAULT_FILTER;
  return HUB_FILTERS.find((filter) => counts[filter.id] > 0)?.id ?? DEFAULT_FILTER;
}

export interface ViewOption {
  value: string;
  label: string;
  /** How many hubs, of any status, the rest of the view keeps with this value chosen. */
  count: number;
}

/**
 * The values of one dimension that have hubs within the rest of the scope,
 * each with its hubs of every status, most first. Hubs of every status, so the
 * number reads the same whichever status filter is pressed, and adds up to the
 * status filters' counts once the value is chosen.
 */
function options(
  items: readonly ViewItem[],
  scope: Scope,
  dimension: Dimension,
  labelOf: (value: string) => string,
): ViewOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!inScope(item, scope, dimension)) continue;
    counts.set(item[dimension], (counts.get(item[dimension]) ?? 0) + 1);
  }
  const list = [...counts].map(([value, count]) => ({ value, label: labelOf(value), count }));
  // The value the view names stays in the list even with no hub, so the control can show it.
  const chosen = scope[dimension];
  if (chosen && !list.some((option) => option.value.toLowerCase() === chosen.toLowerCase())) {
    const known = items.find((item) => item[dimension].toLowerCase() === chosen.toLowerCase());
    const value = known ? known[dimension] : chosen;
    list.push({ value, label: labelOf(value), count: 0 });
  }
  return list.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** The states with hubs in the rest of the view, with how many, most first. */
export function stateOptions(items: readonly ViewItem[], scope: Scope): ViewOption[] {
  return options(items, scope, "state", (code) => STATE_NAMES[code] ?? code);
}

/** The operators with hubs in the rest of the view, with how many, most first. */
export function operatorOptions(items: readonly ViewItem[], scope: Scope): ViewOption[] {
  return options(items, scope, "operator", (name) => name);
}

/** The operator's name as the list spells it, for a name typed in any case. */
export function operatorName(items: readonly ViewItem[], operator: string | null): string | null {
  if (!operator) return null;
  return items.find((item) => sameOperator(item.operator, operator))?.operator ?? operator;
}

/**
 * The list API's query for a view, so a download holds exactly the hubs the
 * page shows. Three filters are open hubs with one feature; "Every hub" names
 * every status.
 */
export function apiParams(
  show: FilterId,
  view: Pick<HubView, "state" | "operator" | "near">,
): URLSearchParams {
  const params = new URLSearchParams();
  switch (show) {
    case "open":
      params.set("status", "open");
      break;
    case "any-truck":
      params.set("status", "open");
      params.set("access", "any-truck");
      break;
    case "megawatt":
      // Megawatt charging a truck of any make may use: not where every megawatt plug is for the Tesla Semi only.
      params.set("status", "open");
      params.set("megawatt", "true");
      params.set("megawatt_tesla_only", "false");
      break;
    case "pull-through":
      params.set("status", "open");
      params.set("pull_through", "true");
      break;
    case "building":
      params.set("status", "building");
      break;
    case "announced":
      params.set("status", "announced");
      break;
    case "all":
      params.set("status", HUB_STATUSES.join(","));
      break;
  }
  if (view.state) params.set("state", view.state);
  if (view.operator) params.set("operator", view.operator);
  if (view.near) params.set("near", view.near);
  return params;
}
