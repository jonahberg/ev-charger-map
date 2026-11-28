/**
 * Shapes of the committed corridor files in data/corridors/, written by
 * scripts/build-corridors.ts. Coordinates are [longitude, latitude] in WGS84.
 */

export type Phase = 1 | 2 | 3 | 4;

export const PHASES: Phase[] = [1, 2, 3, 4];

export interface PlaceRef {
  name: string;
  /** Two-letter state code. */
  state: string;
}

/** A stretch of a route's centreline that is not the route's own mapped road. */
export interface Stretch {
  /** via: carried along another route's road; straight: no road found, joined straight; seam: a short join. */
  kind: "via" | "straight" | "seam";
  via: string | null;
  from: number;
  to: number;
}

export interface RouteData {
  /** URL slug, e.g. "i-10". */
  id: string;
  /** Sign as the freight network files it, e.g. "I10". */
  sign: string;
  /** Display name, e.g. "I-10". */
  name: string;
  /** Tells apart two interstates that share a number, e.g. "Oregon to Utah". */
  qualifier: string | null;
  direction: "west-east" | "south-north";
  from: PlaceRef;
  to: PlaceRef;
  /** Length of the assembled centreline, end to end. */
  miles: number;
  /** Sum of the freight network's LENGTH field over this route's own segments. */
  lengthFieldMiles: number;
  /** The route's own segments that made it onto the centreline, measured on their geometry. */
  ownMiles: number;
  /** Own segments left off the centreline (spurs, second carriageways). */
  offChainMiles: number;
  /**
   * FHWA's Interstate route log, Table 1: miles under this number ("Total Miles")
   * and miles it runs on another route's road (the "Overlap" column).
   */
  published: { miles: number; sharedMiles: number } | null;
  /** Centreline vertices as [longitude, latitude, mile from the start]. */
  line: [number, number, number][];
  /** Each state the centreline crosses, in order, with the miles it spans. */
  states: { state: string; from: number; to: number }[];
  stretches: Stretch[];
  /** Places of 50,000 people or more the route passes. `off` is miles from the centreline. */
  cities: { name: string; state: string; mile: number; population: number; off: number }[];
}

export interface InterstatesFile {
  built: string;
  routes: RouteData[];
}

export interface PhaseInfo {
  phase: Phase;
  years: string;
  outcome: string;
  /** Corridor miles in Table 1 of the strategy, and the share of the freight network. */
  strategyMiles: number;
  strategyShare: number;
  /** Corridor miles in the federal GIS file with this phase's flag set, measured on its geometry. */
  miles: number;
  /** Of those, the miles first prioritised in this phase. */
  newMiles: number;
}

export interface CorridorsFile {
  built: string;
  phases: PhaseInfo[];
  /** Corridor lines by the first phase that includes them. */
  lines: { phase: Phase; coords: [number, number][] }[];
}

export interface HubArea {
  /** The two largest places inside, e.g. "Los Angeles and San Diego". */
  name: string;
  /** The outer ring first, then any holes. */
  rings: [number, number][][];
}

export interface HubsFile {
  built: string;
  /** One set per federal hub file. Phases 1 and 2 share one file. */
  sets: { phases: Phase[]; areas: HubArea[] }[];
}

export interface PortsFile {
  built: string;
  ports: { name: string; city: string; state: string; lng: number; lat: number }[];
}
