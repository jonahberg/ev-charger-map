import { geoBounds, geoConicEqualArea, geoPath, type GeoProjection } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import states from "us-atlas/states-10m.json";
import { STATE_NAMES } from "@/lib/data/labels";

/**
 * A small static locator map for one site: its state drawn on its own
 * projection, the parts of neighbouring states that fall inside the frame,
 * the site, and other truck sites nearby. Everything is returned as plain
 * numbers and SVG path data so a server component can draw it.
 */

export const LOCATOR_WIDTH = 640;
const PADDING = 28;
/** Shortest and tallest frame, as a share of the width. */
const MIN_ASPECT = 0.56;
const MAX_ASPECT = 0.92;
/** Points closer than this (in drawing units) to the previous kept point are dropped. */
const THIN_DISTANCE = 0.8;

export interface LocatorPoint {
  id: number;
  lat: number;
  lng: number;
  vehicleClass: "HD" | "MD";
  planned: boolean;
  megawatt: boolean;
}

export interface LocatorMark extends LocatorPoint {
  x: number;
  y: number;
}

export interface LocatorMap {
  width: number;
  height: number;
  stateName: string;
  /** Path data for the site's state. */
  state: string;
  /** Path data for the other states' land inside the frame. */
  others: string;
  /** The site's position. `inside` is false when its coordinates fall outside the frame. */
  site: { x: number; y: number; inside: boolean };
  /** Other truck sites inside the frame. */
  marks: LocatorMark[];
  /** A round distance and its length in drawing units at the site's latitude. */
  scale: { miles: number; length: number };
}

type StateProperties = { name: string };
const topology = states as unknown as Topology<{ states: GeometryCollection<StateProperties> }>;
const stateFeatures = (
  feature(topology, topology.objects.states) as unknown as {
    features: Feature<Geometry, StateProperties>[];
  }
).features;

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Drops points that sit closer than `minDistance` to the previous kept point
 * in SVG path data made of M, L and Z commands (what d3-geo writes for
 * polygons). Closed rings left with fewer than three points are removed, and
 * open lines with fewer than two.
 */
export function thinPath(d: string, minDistance: number): string {
  const rings: { points: [number, number][]; closed: boolean }[] = [];
  let ring: { points: [number, number][]; closed: boolean } | null = null;
  for (const match of d.matchAll(/([MLZ])([^MLZ]*)/g)) {
    const command = match[1];
    if (command === "Z") {
      if (ring) ring.closed = true;
      ring = null;
      continue;
    }
    const [x, y] = match[2].split(",").map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (command === "M" || !ring) {
      ring = { points: [], closed: false };
      rings.push(ring);
    }
    const last = ring.points.at(-1);
    if (!last || Math.hypot(x - last[0], y - last[1]) >= minDistance) ring.points.push([x, y]);
  }
  return rings
    .filter((r) => r.points.length >= (r.closed ? 3 : 2))
    .map(
      (r) =>
        r.points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${round(x)},${round(y)}`).join("") +
        (r.closed ? "Z" : ""),
    )
    .join("");
}

/** A conic equal-area projection centred on a feature, safe across the antimeridian (Alaska). */
function projectionFor(shape: Feature<Geometry, StateProperties>): GeoProjection {
  const [[west, south], [east, north]] = geoBounds(shape);
  const span = east >= west ? east - west : east + 360 - west;
  const centre = west + span / 2;
  const third = (north - south) / 3;
  return geoConicEqualArea()
    .parallels([south + third, north - third])
    .rotate([-(centre > 180 ? centre - 360 : centre), 0]);
}

const SCALE_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** Picks a round distance whose bar is close to a fifth of the frame width. */
function scaleBar(projection: GeoProjection, lat: number, lng: number, width: number) {
  const origin = projection([lng, lat]);
  // One degree of longitude is about 69.17 miles times the cosine of the latitude.
  const milesPerDegree = 69.17 * Math.cos((lat * Math.PI) / 180);
  const probe = projection([lng + 10 / milesPerDegree, lat]);
  if (!origin || !probe) return { miles: 0, length: 0 };
  const unitsPerMile = Math.hypot(probe[0] - origin[0], probe[1] - origin[1]) / 10;
  const target = width / 5 / unitsPerMile;
  const miles = SCALE_STEPS.reduce((best, step) =>
    Math.abs(Math.log(step / target)) < Math.abs(Math.log(best / target)) ? step : best,
  );
  return { miles, length: round(miles * unitsPerMile) };
}

/**
 * Draws the locator map for a site in `stateCode`. Returns null when the
 * state is not one us-atlas draws.
 */
export function locatorMap(
  stateCode: string,
  site: { lat: number; lng: number },
  neighbours: readonly LocatorPoint[],
): LocatorMap | null {
  const stateName = STATE_NAMES[stateCode];
  const shape = stateName ? stateFeatures.find((item) => item.properties.name === stateName) : undefined;
  if (!stateName || !shape) return null;

  const projection = projectionFor(shape);
  projection.fitSize([1000, 1000], shape);
  const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(shape);
  const aspect = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, (y1 - y0) / Math.max(1, x1 - x0)));
  const width = LOCATOR_WIDTH;
  const height = Math.round(width * aspect);

  projection.fitExtent(
    [
      [PADDING, PADDING],
      [width - PADDING, height - PADDING],
    ],
    shape,
  );
  projection.clipExtent([
    [0, 0],
    [width, height],
  ]);
  const path = geoPath(projection).digits(1);

  const others = stateFeatures
    .filter((item) => item !== shape)
    .map((item) => path(item) ?? "")
    .join("");

  const inFrame = (point: [number, number] | null): point is [number, number] =>
    point !== null && point[0] >= 0 && point[0] <= width && point[1] >= 0 && point[1] <= height;

  const sitePoint = projection([site.lng, site.lat]);
  const marks = neighbours.flatMap((item) => {
    const point = projection([item.lng, item.lat]);
    return inFrame(point) ? [{ ...item, x: round(point[0]), y: round(point[1]) }] : [];
  });

  return {
    width,
    height,
    stateName,
    state: thinPath(path(shape) ?? "", THIN_DISTANCE),
    others: thinPath(others, THIN_DISTANCE),
    site: {
      x: round(sitePoint?.[0] ?? width / 2),
      y: round(sitePoint?.[1] ?? height / 2),
      inside: inFrame(sitePoint),
    },
    marks,
    scale: scaleBar(projection, site.lat, site.lng, width),
  };
}
