import { geoAlbersUsa } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import albers from "us-atlas/states-albers-10m.json";

import { USA_HEIGHT, USA_WIDTH } from "./size";

export { USA_HEIGHT, USA_WIDTH };

const projection = geoAlbersUsa()
  .scale(1300)
  .translate([USA_WIDTH / 2, USA_HEIGHT / 2]);

/** Projects a station onto the static US map. Returns null outside the 50 states and DC. */
export function projectUsa(lng: number, lat: number): [number, number] | null {
  const point = projection([lng, lat]);
  return point ? [Math.round(point[0] * 10) / 10, Math.round(point[1] * 10) / 10] : null;
}

const topology = albers as unknown as Topology<{ states: GeometryCollection; nation: GeometryCollection }>;

const nationRings: number[][][] = (() => {
  const nation = feature(topology, topology.objects.nation);
  const rings: number[][][] = [];
  for (const item of nation.features) {
    const geometry = item.geometry;
    const polygons =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : geometry.type === "Polygon"
          ? [geometry.coordinates]
          : [];
    for (const polygon of polygons) for (const ring of polygon) rings.push(ring);
  }
  return rings;
})();

/** Whether a point on the static US map falls on land (even-odd test against the national outline). */
export function insideUsa(x: number, y: number): boolean {
  let inside = false;
  for (const ring of nationRings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Same Albers projection as the board. Keep each polygon separate so the seams mark state lines. */
export function stateShapes(): string[] {
  const states = feature(topology, topology.objects.states);
  return states.features.flatMap(({ geometry }) => {
    const polygons =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : geometry.type === "Polygon"
          ? [geometry.coordinates]
          : [];
    return polygons.map((poly) =>
      poly
        .map((ring) => {
          let last = "";
          const points = ring
            .map(([x, y]) => Math.round(x) + "," + Math.round(y))
            .filter((point) => {
              if (point === last) return false;
              last = point;
              return true;
            });
          return "M" + points.join("L") + "Z";
        })
        .join(""),
    );
  });
}
