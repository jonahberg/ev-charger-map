import { geoBounds, geoCentroid, geoConicConformal, geoPath, type GeoProjection } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from "geojson";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import states from "us-atlas/states-10m.json";
import { STATE_NAMES } from "@/lib/data/labels";
import { distanceMiles } from "@/lib/data/states";

type StateProperties = { name: string };
type StateFeature = Feature<Geometry, StateProperties>;

const topology = states as unknown as Topology<{
  states: GeometryCollection<StateProperties>;
  nation: GeometryCollection;
}>;
const collection = feature(topology, topology.objects.states) as FeatureCollection<Geometry, StateProperties>;
const byName = new Map(collection.features.map((item) => [item.properties.name, item]));

/** The outline of a state (or DC, or Puerto Rico) from the U.S. Census atlas, in longitude and latitude. */
export function stateFeature(code: string): StateFeature | null {
  const name = STATE_NAMES[code];
  return name ? (byName.get(name) ?? null) : null;
}

/** Every vertex of a state's outline as [lng, lat]: its land borders and its coast. */
export function stateOutline(code: string): [number, number][] {
  const shape = stateFeature(code);
  if (!shape) return [];
  const geometry = shape.geometry as Polygon | MultiPolygon;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.flatMap((rings) =>
    rings.flatMap((ring) => ring.map(([lng, lat]) => [lng, lat] as [number, number])),
  );
}

/**
 * A conformal conic projection centred on the state, with standard parallels
 * a sixth of the way in from its north and south edges, the way state base
 * maps are usually drawn. Rotating to the state's own centre keeps Alaska's
 * Aleutians, which cross the 180th meridian, in one piece.
 */
function projectionFor(shape: StateFeature): GeoProjection {
  const [lng] = geoCentroid(shape);
  const [[, south], [, north]] = geoBounds(shape);
  const inset = (north - south) / 6;
  const parallels: [number, number] = [south + inset, north - inset];
  const middle = (south + north) / 2;
  return geoConicConformal()
    .rotate([-lng, 0])
    .center([0, middle])
    .parallels(parallels[0] === parallels[1] ? [middle - 0.5, middle + 0.5] : parallels);
}

export interface StateFrame {
  width: number;
  height: number;
  /** The state's land, as SVG path data. */
  land: string;
  /** Neighbouring land, clipped to the frame. */
  around: string;
  /** Borders between states inside the frame. */
  borders: string;
  /** Drawing units per mile at the middle of the frame. */
  unitsPerMile: number;
  /** Places a [lng, lat] point in the frame, or null when it falls outside. */
  project: (lng: number, lat: number) => [number, number] | null;
}

const PAD = 14;

/** A drawing frame fitted to one state, at most `maxWidth` by `maxHeight` units. */
export function stateFrame(code: string, maxWidth = 760, maxHeight = 560): StateFrame | null {
  const shape = stateFeature(code);
  if (!shape) return null;
  const projection = projectionFor(shape);
  const path = geoPath(projection).digits(1);

  projection.fitSize([1000, 1000], shape);
  const [[x0, y0], [x1, y1]] = path.bounds(shape);
  const aspect = (x1 - x0) / Math.max(1, y1 - y0);
  const innerWidth = Math.min(maxWidth - PAD * 2, (maxHeight - PAD * 2) * aspect);
  const width = Math.round(innerWidth + PAD * 2);
  const height = Math.round(innerWidth / aspect + PAD * 2);

  projection.fitExtent(
    [
      [PAD, PAD],
      [width - PAD, height - PAD],
    ],
    shape,
  );
  projection.clipExtent([
    [0, 0],
    [width, height],
  ]);

  const others: FeatureCollection<Geometry, StateProperties> = {
    type: "FeatureCollection",
    features: collection.features.filter((item) => item !== shape),
  };
  const borders = mesh(topology, topology.objects.states, (a, b) => a !== b);

  // Measure a degree of longitude across the middle of the frame.
  const [midLng, midLat] = projection.invert!([width / 2, height / 2]) ?? [0, 0];
  const west = projection([midLng - 0.5, midLat]);
  const east = projection([midLng + 0.5, midLat]);
  const units = west && east ? Math.hypot(east[0] - west[0], east[1] - west[1]) : 0;
  const miles = distanceMiles([midLng - 0.5, midLat], [midLng + 0.5, midLat]);

  return {
    width,
    height,
    unitsPerMile: miles > 0 ? units / miles : 0,
    land: path(shape) ?? "",
    around: path(others) ?? "",
    borders: path(borders) ?? "",
    project(lng, lat) {
      const point = projection([lng, lat]);
      if (!point) return null;
      const [x, y] = point;
      if (x < 0 || y < 0 || x > width || y > height) return null;
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    },
  };
}

const SCALE_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** A round scale-bar length near a fifth of the frame's width. */
export function scaleBar(unitsPerMile: number, width: number): { miles: number; units: number } | null {
  if (unitsPerMile <= 0) return null;
  const target = (width * 0.2) / unitsPerMile;
  const miles = SCALE_STEPS.reduce((best, step) =>
    Math.abs(Math.log(step / target)) < Math.abs(Math.log(best / target)) ? step : best,
  );
  return { miles, units: miles * unitsPerMile };
}

/**
 * One dot per drawing unit that holds at least one site, as SVG path data
 * drawn with a round line cap (the same technique as the national map's dust layer).
 */
export function dotPath(points: [number, number][]): string {
  const cells = new Set<string>();
  for (const [x, y] of points) cells.add(`${Math.round(x)} ${Math.round(y)}`);
  return [...cells].map((cell) => `M${cell}h0`).join("");
}
