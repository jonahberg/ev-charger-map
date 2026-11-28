import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DATASET_TAG, getSummary, getTruckSites } from "@/lib/data/queries";
import { hasMegawatt } from "@/lib/data/stats";
import type { Station } from "@/lib/data/types";
import { projectUsa } from "@/lib/geo/usa";
import {
  earliestPhaseNear,
  gapsAlong,
  hubsReached,
  indexCorridors,
  longestGap,
  placeSites,
  type CorridorIndex,
  type Gap,
} from "./analysis";
import { CORRIDORS, findRoute, HUBS, INTERSTATES, PORTS } from "./data";
import { ON_ROUTE_MILES } from "./place";
import type { Phase, PhaseInfo, PlaceRef, RouteData } from "./types";

/** The parts of a truck site the corridor pages show. */
export interface CorridorSite {
  id: number;
  name: string;
  city: string;
  state: string;
  network: string | null;
  vehicleClass: "HD" | "MD";
  status: "E" | "P" | "T";
  maxKw: number;
  ports: number;
  megawatt: boolean;
  lng: number;
  lat: number;
}

function toSite(station: Station): CorridorSite {
  return {
    id: station.id,
    lng: station.lng,
    lat: station.lat,
    name: station.name,
    city: station.city,
    state: station.state,
    network: station.network,
    vehicleClass: station.vehicleClass as "HD" | "MD",
    status: station.status,
    maxKw: station.maxKw,
    ports: station.ports,
    megawatt: hasMegawatt(station),
  };
}

const isOpenHeavy = (site: { vehicleClass: string; status: string }) => site.vehicleClass === "HD" && site.status === "E";
const isOpenTruck = (site: { status: string }) => site.status === "E";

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

function endLabel(place: PlaceRef, which: "start" | "end", route: RouteData): string {
  const side =
    route.direction === "west-east" ? (which === "start" ? "west" : "east") : which === "start" ? "south" : "north";
  return `the ${side} end near ${place.name}, ${place.state}`;
}

function gapView(gap: Gap<CorridorSite>, route: RouteData): GapView {
  const side = (site: CorridorSite | null, which: "start" | "end"): GapEnd =>
    site
      ? { label: `${site.city}, ${site.state}`, site: { id: site.id, name: site.name } }
      : { label: endLabel(which === "start" ? route.from : route.to, which, route), site: null };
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

function analyseRoute(route: RouteData, sites: CorridorSite[]) {
  const placed: PlacedSite[] = placeSites(route, sites).map((entry) => ({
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

let corridorIndex: CorridorIndex | undefined;
function corridorsIndex(): CorridorIndex {
  corridorIndex ??= indexCorridors(CORRIDORS.lines);
  return corridorIndex;
}

export interface RouteSummary {
  id: string;
  name: string;
  qualifier: string | null;
  from: PlaceRef;
  to: PlaceRef;
  miles: number;
  heavyOpen: number;
  truckOpen: number;
  longestHeavy: GapView | null;
  longestTruck: GapView | null;
}

export interface PhaseStat extends PhaseInfo {
  /** Open sites within 5 miles of this phase's corridors (corridors are cumulative). */
  heavyOpen: number;
  truckOpen: number;
  heavyPlanned: number;
  hubAreas: { name: string; reached: boolean }[];
  /** Whether this phase shares its hub file with another (phases 1 and 2 do). */
  sharedHubFile: Phase[];
}

export interface MapMark {
  id: number;
  x: number;
  y: number;
  name: string;
  place: string;
  vehicleClass: "HD" | "MD";
  planned: boolean;
  megawatt: boolean;
  maxKw: number;
  ports: number;
  /** The earliest phase whose corridors pass within 5 miles, or null. */
  phase: Phase | null;
}

export interface CorridorOverview {
  date: string;
  thresholdMiles: number;
  phases: PhaseStat[];
  routes: RouteSummary[];
  marks: MapMark[];
  ports: { name: string; city: string; state: string; x: number; y: number }[];
  /** Open public sites marked for each class, nationally, for scale. */
  national: { heavyOpen: number; truckOpen: number };
  /** Share of open public fast-charging records with no vehicle class, in percent. */
  notReportedShare: number;
}

/** The national picture: phases, the sites on their corridors, and every interstate's summary. */
export async function getCorridorOverview(): Promise<CorridorOverview> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const [summary, stations] = await Promise.all([getSummary(), getTruckSites()]);
  const sites = stations.map(toSite);
  const index = corridorsIndex();

  const withPhase = stations.map((station, i) => ({
    site: sites[i],
    phase: earliestPhaseNear(index, [station.lng, station.lat], ON_ROUTE_MILES),
    point: [station.lng, station.lat] as [number, number],
  }));

  const phases: PhaseStat[] = CORRIDORS.phases.map((info) => {
    const on = withPhase.filter((entry) => entry.phase !== null && entry.phase <= info.phase);
    const set = HUBS.sets.find((entry) => entry.phases.includes(info.phase))!;
    const heavyPoints = withPhase.filter((entry) => isOpenHeavy(entry.site)).map((entry) => entry.point);
    const reached = hubsReached(set.areas, heavyPoints);
    return {
      ...info,
      heavyOpen: on.filter((entry) => isOpenHeavy(entry.site)).length,
      truckOpen: on.filter((entry) => isOpenTruck(entry.site)).length,
      heavyPlanned: on.filter((entry) => entry.site.vehicleClass === "HD" && entry.site.status === "P").length,
      hubAreas: set.areas.map((area, i) => ({ name: area.name, reached: reached[i] })),
      sharedHubFile: set.phases.length > 1 ? set.phases : [],
    };
  });

  const routes: RouteSummary[] = INTERSTATES.routes.map((route) => {
    const { placed, longestHeavy, longestTruck } = analyseRoute(route, sites);
    return {
      id: route.id,
      name: route.name,
      qualifier: route.qualifier,
      from: route.from,
      to: route.to,
      miles: route.miles,
      heavyOpen: placed.filter(isOpenHeavy).length,
      truckOpen: placed.filter(isOpenTruck).length,
      longestHeavy,
      longestTruck,
    };
  });

  const marks: MapMark[] = withPhase
    .filter((entry) => entry.site.status !== "T")
    .flatMap(({ site, phase }) => {
      const point = projectUsa(site.lng, site.lat);
      if (!point) return [];
      return [
        {
          id: site.id,
          x: point[0],
          y: point[1],
          name: site.name,
          place: `${site.city}, ${site.state}`,
          vehicleClass: site.vehicleClass,
          planned: site.status === "P",
          megawatt: site.megawatt,
          maxKw: site.maxKw,
          ports: site.ports,
          phase,
        },
      ];
    })
    // Planned under open, medium under heavy, so the marks that matter most sit on top.
    .sort((a, b) => Number(b.planned) - Number(a.planned) || Number(a.vehicleClass === "HD") - Number(b.vehicleClass === "HD"));

  const ports = PORTS.ports.flatMap((port) => {
    const point = projectUsa(port.lng, port.lat);
    return point ? [{ name: port.name, city: port.city, state: port.state, x: point[0], y: point[1] }] : [];
  });

  return {
    date: summary.date,
    thresholdMiles: ON_ROUTE_MILES,
    phases,
    routes,
    marks,
    ports,
    national: { heavyOpen: summary.open.HD, truckOpen: summary.open.HD + summary.open.MD },
    notReportedShare: Math.round((summary.open.none / summary.open.total) * 100),
  };
}

export interface RouteDetail {
  date: string;
  thresholdMiles: number;
  route: Omit<RouteData, "line">;
  sites: PlacedSite[];
  heavyGaps: GapView[];
  truckGaps: GapView[];
  longestHeavy: GapView | null;
  longestTruck: GapView | null;
  notReportedShare: number;
}

/** One interstate: every truck site within 5 miles, in route order, and the gaps between them. */
export async function getRouteDetail(id: string): Promise<RouteDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const route = findRoute(id);
  if (!route) return null;
  const [summary, stations] = await Promise.all([getSummary(), getTruckSites()]);
  const { placed, heavyGaps, truckGaps, longestHeavy, longestTruck } = analyseRoute(route, stations.map(toSite));
  const { line, ...rest } = route;
  void line;
  return {
    date: summary.date,
    thresholdMiles: ON_ROUTE_MILES,
    route: rest,
    sites: placed,
    heavyGaps,
    truckGaps,
    longestHeavy,
    longestTruck,
    notReportedShare: Math.round((summary.open.none / summary.open.total) * 100),
  };
}
