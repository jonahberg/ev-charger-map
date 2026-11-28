/**
 * What the corridor pages say about a route and about each phase, as pure
 * functions over plain data (no dataset, no cache), so they can be tested.
 */
import {
  earliestPhaseNear,
  gapsAlong,
  hubsReached,
  longestGap,
  placeSites,
  type CorridorIndex,
  type Gap,
} from "./analysis";
import { ON_ROUTE_MILES } from "./place";
import type { HubsFile, Phase, PhaseInfo, PlaceRef, RouteData } from "./types";

/** The parts of a truck site the corridor pages use. */
export interface CorridorSite {
  id: number;
  name: string;
  city: string;
  state: string;
  network: string | null;
  vehicleClass: "HD" | "MD";
  /** E = open, P = planned, T = temporarily unavailable. */
  status: "E" | "P" | "T";
  maxKw: number;
  ports: number;
  megawatt: boolean;
  lng: number;
  lat: number;
}

export const isOpenHeavy = (site: Pick<CorridorSite, "vehicleClass" | "status">) =>
  site.vehicleClass === "HD" && site.status === "E";
/** Open and marked medium-duty or heavy-duty: "medium-duty or larger". */
export const isOpenTruck = (site: Pick<CorridorSite, "status">) => site.status === "E";

/** One end of a gap: a site, or an end of the route. */
export interface GapEnd {
  label: string;
  site: { id: number; name: string } | null;
}

export interface GapView {
  from: number;
  to: number;
  miles: number;
  start: GapEnd;
  end: GapEnd;
  /** States the gap crosses, in order. */
  states: string[];
}

/** "the west end near Santa Monica, CA": route ends are labelled by the nearest Census place. */
export function endLabel(
  route: Pick<RouteData, "direction" | "from" | "to">,
  which: "start" | "end",
): string {
  const side =
    route.direction === "west-east"
      ? which === "start"
        ? "west"
        : "east"
      : which === "start"
        ? "south"
        : "north";
  const place: PlaceRef = which === "start" ? route.from : route.to;
  return `the ${side} end near ${place.name}, ${place.state}`;
}

export function gapView(
  gap: Gap<CorridorSite>,
  route: Pick<RouteData, "direction" | "from" | "to" | "states">,
): GapView {
  const side = (site: CorridorSite | null, which: "start" | "end"): GapEnd =>
    site
      ? { label: `${site.city}, ${site.state}`, site: { id: site.id, name: site.name } }
      : { label: endLabel(route, which), site: null };
  return {
    from: gap.from,
    to: gap.to,
    miles: gap.miles,
    start: side(gap.start, "start"),
    end: side(gap.end, "end"),
    states: route.states.filter((run) => run.to > gap.from && run.from < gap.to).map((run) => run.state),
  };
}

export interface PlacedSite extends CorridorSite {
  mile: number;
  offMiles: number;
}

export interface RouteAnalysis {
  /** Every truck site within the threshold, any status, in route order. */
  placed: PlacedSite[];
  heavyGaps: GapView[];
  truckGaps: GapView[];
  longestHeavy: GapView | null;
  longestTruck: GapView | null;
}

/** Sites on a route and the gaps between open heavy-duty sites, and between open sites of medium-duty or larger. */
export function analyseRoute(
  route: RouteData,
  sites: CorridorSite[],
  threshold = ON_ROUTE_MILES,
): RouteAnalysis {
  const placed: PlacedSite[] = placeSites(route, sites, threshold).map((entry) => ({
    ...entry.site,
    mile: entry.mile,
    offMiles: entry.offMiles,
  }));
  const stops = (keep: (site: PlacedSite) => boolean) =>
    placed.filter(keep).map((site) => ({ mile: site.mile, site: site as CorridorSite }));
  const heavyGaps = gapsAlong(route.miles, stops(isOpenHeavy)).map((gap) => gapView(gap, route));
  const truckGaps = gapsAlong(route.miles, stops(isOpenTruck)).map((gap) => gapView(gap, route));
  return {
    placed,
    heavyGaps,
    truckGaps,
    longestHeavy: longestGap(heavyGaps),
    longestTruck: longestGap(truckGaps),
  };
}

export interface PhaseStat extends PhaseInfo {
  /** Open sites within the threshold of this phase's corridors (corridors are cumulative). */
  heavyOpen: number;
  truckOpen: number;
  heavyPlanned: number;
  /** The phase's hub areas, and whether an open heavy-duty site lies inside each. */
  hubAreas: { name: string; reached: boolean }[];
  /** The phases that share this phase's hub file, when more than one does (Phases 1 and 2). */
  sharedHubFile: Phase[];
}

export interface SiteOnCorridors {
  site: CorridorSite;
  /** The earliest phase whose corridors pass within the threshold, or null. */
  phase: Phase | null;
}

/** Each site with the earliest phase whose corridors pass within the threshold. */
export function sitesOnCorridors(
  index: CorridorIndex,
  sites: CorridorSite[],
  threshold = ON_ROUTE_MILES,
): SiteOnCorridors[] {
  return sites.map((site) => ({ site, phase: earliestPhaseNear(index, [site.lng, site.lat], threshold) }));
}

/** Per-phase counts: sites on the phase's corridors, and hub areas holding an open heavy-duty site. */
export function phaseStats(phases: PhaseInfo[], hubs: HubsFile, sites: SiteOnCorridors[]): PhaseStat[] {
  const heavyPoints = sites
    .filter((entry) => isOpenHeavy(entry.site))
    .map((entry) => [entry.site.lng, entry.site.lat] as [number, number]);
  return phases.map((info) => {
    const on = sites.filter((entry) => entry.phase !== null && entry.phase <= info.phase);
    const set = hubs.sets.find((entry) => entry.phases.includes(info.phase));
    const reached = set ? hubsReached(set.areas, heavyPoints) : [];
    return {
      ...info,
      heavyOpen: on.filter((entry) => isOpenHeavy(entry.site)).length,
      truckOpen: on.filter((entry) => isOpenTruck(entry.site)).length,
      heavyPlanned: on.filter((entry) => entry.site.vehicleClass === "HD" && entry.site.status === "P")
        .length,
      hubAreas: set ? set.areas.map((area, i) => ({ name: area.name, reached: reached[i] })) : [],
      sharedHubFile: set && set.phases.length > 1 ? set.phases : [],
    };
  });
}
