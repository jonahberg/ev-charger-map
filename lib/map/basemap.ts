/**
 * The street basemap under the interactive map. One place to change provider.
 * OpenFreeMap serves OpenStreetMap vector tiles without an API key. The two
 * styles in public/map-style were retuned from OpenFreeMap's dark and positron
 * styles (keeping their sources, sprite and glyphs); lib/map/theme.ts repaints
 * them from the site's color tokens when the map loads. The tile source's
 * TileJSON carries the required credit, "OpenFreeMap © OpenMapTiles Data from
 * OpenStreetMap", which the map's attribution control shows.
 */
import { parseColor } from "./theme";

export type ColorScheme = "dark" | "light";

export const BASEMAP = {
  styles: { dark: "/map-style/dark.json", light: "/map-style/light.json" } satisfies Record<
    ColorScheme,
    string
  >,
  /** Lower 48 states, [west, south, east, north]. */
  bounds: [-125, 24.3, -66.7, 49.5] as [number, number, number, number],
} as const;

export const MAP_WORKER_URL = "/vendor/maplibre-gl-worker.mjs";

/**
 * The page's color scheme, read from the paper token itself: light paper means
 * the light basemap. This follows whatever sets the tokens (a theme choice, the
 * device setting, print) without knowing the rules.
 */
export function currentScheme(): ColorScheme {
  const paper = parseColor(getComputedStyle(document.documentElement).getPropertyValue("--paper"));
  if (!paper) return "dark";
  const [r, g, b] = paper;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5 ? "light" : "dark";
}
