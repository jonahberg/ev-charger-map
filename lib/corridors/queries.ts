import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DATASET_TAG, getSummary, getTruckSites } from "@/lib/data/queries";
import { hasMegawatt } from "@/lib/data/stats";
import type { Station } from "@/lib/data/types";
import { projectUsa } from "@/lib/geo/usa";
import { indexCorridors, type CorridorIndex } from "./analysis";
import {
  analyseRoute,
  isOpenHeavy,
  isOpenTruck,
  phaseStats,
  sitesOnCorridors,
  type CorridorSite,
  type GapView,
  type PhaseStat,
  type PlacedSite,
} from "./coverage";
import { CORRIDORS, findRoute, HUBS, INTERSTATES, PORTS } from "./data";
import { ON_ROUTE_MILES } from "./place";
import type { Phase, PlaceRef, RouteData } from "./types";

export type { CorridorSite, GapEnd, GapView, PhaseStat, PlacedSite } from "./coverage";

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

  const withPhase = sitesOnCorridors(index, sites, ON_ROUTE_MILES);
  const phases: PhaseStat[] = phaseStats(CORRIDORS.phases, HUBS, withPhase);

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
    .sort(
      (a, b) =>
        Number(b.planned) - Number(a.planned) ||
        Number(a.vehicleClass === "HD") - Number(b.vehicleClass === "HD"),
    );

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
  const { placed, heavyGaps, truckGaps, longestHeavy, longestTruck } = analyseRoute(
    route,
    stations.map(toSite),
  );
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
