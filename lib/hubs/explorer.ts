import { HUB_ACCESS, type HubAccess } from "./types";
import { apiParams, parseView, viewHref, type HubView } from "./view";
import type { FilterId } from "./filter";

export const POWER_CHOICES = [150, 250, 350, 500, 1000] as const;
export const COMPARE_LIMIT = 3;

export interface Choices {
  access: HubAccess | null;
  through: boolean;
  megawatt: boolean;
  confirmed: boolean;
  power: number | null;
}
export interface Explorer extends HubView, Choices {
  compare: string[];
  sort: "size" | "name" | "power" | "review";
}
export interface FleetHub {
  accessCode: HubAccess;
  through: boolean;
  megawatt: boolean;
  reported: boolean;
  topKw: number | null;
}
export const CLEAR: Choices = {
  access: null,
  through: false,
  megawatt: false,
  confirmed: false,
  power: null,
};

/** The original single-feature bookmarks still open on the same subset of open hubs. */
export function readExplorer(params: Pick<URLSearchParams, "get">, slugs: ReadonlySet<string>): Explorer {
  const view = parseView(params);
  const oldFeature = view.show === "any-truck" || view.show === "megawatt" || view.show === "pull-through";
  const sort = params.get("sort");
  const chosen =
    params
      .get("compare")
      ?.split(",")
      .filter((slug) => slugs.has(slug)) ?? [];
  return {
    ...view,
    show: oldFeature ? "open" : view.show,
    access:
      view.show === "any-truck"
        ? "any-truck"
        : (HUB_ACCESS.find((value) => value === params.get("access")) ?? null),
    through: view.show === "pull-through" || params.get("through") === "1",
    megawatt: view.show === "megawatt" || params.get("mcs") === "1",
    power: POWER_CHOICES.find((value) => String(value) === params.get("kw")) ?? null,
    confirmed: params.get("confirmed") === "1",
    compare: [...new Set(chosen)].slice(0, COMPARE_LIMIT),
    sort: sort === "name" || sort === "power" || sort === "review" ? sort : "size",
  };
}

export function choicesMatch(hub: FleetHub, choices: Choices): boolean {
  return (
    (!choices.access || choices.access === hub.accessCode) &&
    (!choices.through || hub.through) &&
    (!choices.megawatt || hub.megawatt) &&
    (!choices.confirmed || !hub.reported) &&
    (!choices.power || (hub.topKw ?? 0) >= choices.power)
  );
}

export function explorerHref(view: Explorer): string {
  const params = new URLSearchParams(viewHref(view).split("?")[1] ?? "");
  if (view.show === "open") params.set("show", "open");
  if (view.access) params.set("access", view.access);
  if (view.through) params.set("through", "1");
  if (view.megawatt) params.set("mcs", "1");
  if (view.power) params.set("kw", String(view.power));
  if (view.confirmed) params.set("confirmed", "1");
  if (view.compare.length) params.set("compare", view.compare.join(","));
  if (view.sort !== "size" && !view.near) params.set("sort", view.sort);
  return params.size ? "/?" + params : "/";
}

export function exportParams(view: Explorer, status: FilterId): URLSearchParams {
  const params = apiParams(status, view);
  if (view.access) params.set("access", view.access);
  if (view.megawatt) {
    params.set("megawatt", "true");
    params.set("megawatt_tesla_only", "false");
  }
  if (view.through) params.set("pull_through", "true");
  if (view.power) params.set("min_kw", String(view.power));
  if (view.confirmed) params.set("confirmed", "true");
  return params;
}
