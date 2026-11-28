import type { StyleSpecification } from "maplibre-gl";

/**
 * Basemap layers name the color tokens they are painted with in their
 * metadata, under "chargefleet:paint": a token name like "land", or a mix like
 * ["mix", "land", "ink", 0.5] (halfway from land to ink). At load the map
 * reads the tokens from the page and repaints, so the basemap follows
 * app/globals.css in both color schemes.
 */
export type Recipe = string | ["mix", string, string, number];
export type Tokens = Record<string, string>;

export const MAP_TOKENS = [
  "paper",
  "panel",
  "land",
  "ink",
  "ink-2",
  "ink-3",
  "line",
  "line-strong",
  "hd",
  "md",
  "dust",
] as const;

/** The current value of each token, from the root element's computed style. */
export function readTokens(): Tokens {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(MAP_TOKENS.map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
}

/** Parses #rgb, #rrggbb and rgb()/rgba() into [r, g, b, a]. */
export function parseColor(value: string): [number, number, number, number] | null {
  const text = value.trim();
  const short = text.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short)
    return [...short.slice(1, 4).map((digit) => parseInt(digit + digit, 16)), 1] as [
      number,
      number,
      number,
      number,
    ];
  const long = text.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i);
  if (long) {
    const [r, g, b] = long.slice(1, 4).map((pair) => parseInt(pair, 16));
    return [r, g, b, long[4] ? parseInt(long[4], 16) / 255 : 1];
  }
  const rgb = text.match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const parts = rgb[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      return [parts[0], parts[1], parts[2], Number.isFinite(parts[3]) ? parts[3] : 1];
    }
  }
  return null;
}

export function toRgb([r, g, b, a]: [number, number, number, number]): string {
  const channels = [r, g, b].map((value) => Math.round(Math.min(255, Math.max(0, value))));
  return a < 1 ? `rgba(${channels.join(",")},${a})` : `rgb(${channels.join(",")})`;
}

/** A color part of the way from `a` to `b`, in sRGB. */
export function mix(a: string, b: string, amount: number): string | null {
  const from = parseColor(a);
  const to = parseColor(b);
  if (!from || !to) return null;
  return toRgb(
    from.map((value, index) => value + (to[index] - value) * amount) as [number, number, number, number],
  );
}

export function withAlpha(color: string, alpha: number): string {
  const parsed = parseColor(color);
  return parsed ? toRgb([parsed[0], parsed[1], parsed[2], alpha]) : color;
}

export function evaluate(recipe: Recipe, tokens: Tokens): string | null {
  if (typeof recipe === "string") return tokens[recipe] || null;
  const [, a, b, amount] = recipe;
  return tokens[a] && tokens[b] ? mix(tokens[a], tokens[b], amount) : null;
}

/** Repaints every layer that names its tokens. Layers without a recipe, and recipes for missing tokens, keep the file's color. */
export function themeStyle(style: StyleSpecification, tokens: Tokens): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const recipes = (layer.metadata as Record<string, unknown> | undefined)?.["chargefleet:paint"] as
        Record<string, Recipe> | undefined;
      if (!recipes) return layer;
      const paint: Record<string, unknown> = { ...(layer as { paint?: Record<string, unknown> }).paint };
      for (const [property, recipe] of Object.entries(recipes)) {
        const color = evaluate(recipe, tokens);
        if (color) paint[property] = color;
      }
      return { ...layer, paint } as typeof layer;
    }),
  };
}
