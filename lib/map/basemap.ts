/**
 * The street basemap under the interactive map. One place to change provider.
 * OpenFreeMap serves OpenStreetMap vector tiles without an API key.
 */
export const BASEMAP = {
  style: "https://tiles.openfreemap.org/styles/positron",
  /** Lower 48 states, [west, south, east, north]. */
  bounds: [-125, 24.3, -66.7, 49.5] as [number, number, number, number],
} as const;

export const MAP_WORKER_URL = "/vendor/maplibre-gl-worker.mjs";
