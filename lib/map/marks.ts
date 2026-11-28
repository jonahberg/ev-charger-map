import { withAlpha, type Tokens } from "./theme";

/**
 * The map's site marks, drawn as lamps in the page's tokens, as on the front
 * page: amber heavy-duty lamps with a soft glow (larger for megawatt sites),
 * smaller blue medium-duty lamps, rings for planned sites, and rings around
 * the hovered and selected site. Regenerated whenever the color scheme changes.
 */
export type MarkSize = "mw" | "hd" | "md" | "ctx";

/** Diameter of each mark in CSS pixels. */
export const MARK_PX: Record<MarkSize, number> = { mw: 14, hd: 10, md: 8, ctx: 4 };

export interface MarkImage {
  id: string;
  data: ImageData;
  pixelRatio: number;
}

function canvas(size: number, ratio: number): CanvasRenderingContext2D {
  const element = document.createElement("canvas");
  element.width = Math.ceil(size * ratio);
  element.height = Math.ceil(size * ratio);
  const context = element.getContext("2d")!;
  context.scale(ratio, ratio);
  return context;
}

function image(id: string, context: CanvasRenderingContext2D, ratio: number): MarkImage {
  return {
    id,
    data: context.getImageData(0, 0, context.canvas.width, context.canvas.height),
    pixelRatio: ratio,
  };
}

function disc(context: CanvasRenderingContext2D, center: number, radius: number, color: string) {
  context.beginPath();
  context.arc(center, center, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

/** A lit lamp with a hairline of paper around it, and an optional glow. */
function lit(id: string, size: number, color: string, tokens: Tokens, ratio: number, glow: boolean) {
  const pad = glow ? 12 : 2;
  const extent = size + pad * 2;
  const center = extent / 2;
  const context = canvas(extent, ratio);
  if (glow) {
    context.shadowColor = withAlpha(color, 0.7);
    context.shadowBlur = 10 * ratio;
    disc(context, center, size / 2, withAlpha(color, 0.5));
    context.shadowColor = "transparent";
    context.shadowBlur = 0;
  }
  disc(context, center, size / 2 + 1, tokens.paper);
  disc(context, center, size / 2, color);
  return image(id, context, ratio);
}

/** A planned site: a ring in the class color around a dark middle. */
function hollow(id: string, size: number, color: string, border: number, tokens: Tokens, ratio: number) {
  const extent = size + 4;
  const center = extent / 2;
  const context = canvas(extent, ratio);
  disc(context, center, size / 2 + 1, tokens.paper);
  disc(context, center, size / 2, color);
  disc(context, center, size / 2 - border, tokens.paper);
  return image(id, context, ratio);
}

/** A ring drawn `gap` pixels outside a mark of the given size. */
function ring(id: string, size: number, gap: number, width: number, color: string, ratio: number) {
  const radius = size / 2 + gap + width / 2;
  const extent = Math.ceil(radius * 2 + width + 2);
  const context = canvas(extent, ratio);
  context.beginPath();
  context.arc(extent / 2, extent / 2, radius, 0, Math.PI * 2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
  return image(id, context, ratio);
}

export function markImages(tokens: Tokens, ratio: number): MarkImage[] {
  const images = [
    lit("cf-mw", MARK_PX.mw, tokens.hd, tokens, ratio, true),
    lit("cf-hd", MARK_PX.hd, tokens.hd, tokens, ratio, true),
    lit("cf-md", MARK_PX.md, tokens.md, tokens, ratio, false),
    lit("cf-dot", MARK_PX.ctx + 2, tokens.dust, tokens, ratio, false),
    hollow("cf-mw-planned", MARK_PX.mw, tokens.hd, 1.75, tokens, ratio),
    hollow("cf-hd-planned", MARK_PX.hd, tokens.hd, 1.5, tokens, ratio),
    hollow("cf-md-planned", MARK_PX.md, tokens.md, 1.25, tokens, ratio),
  ];
  // The numbered badge that ties a list row to its mark: an 18px ink square.
  const badge = canvas(18, ratio);
  badge.fillStyle = tokens.ink;
  badge.fillRect(0, 0, 18, 18);
  images.push(image("cf-badge", badge, ratio));
  for (const size of Object.keys(MARK_PX) as MarkSize[]) {
    images.push(ring(`cf-selected-${size}`, MARK_PX[size], 4, 1.5, tokens.ink, ratio));
    images.push(ring(`cf-hover-${size}`, MARK_PX[size], 3, 1, tokens["ink-2"], ratio));
  }
  return images;
}

/** Which mark a site gets. */
export function markSize(site: {
  vehicleClass: string | null;
  maxKw: number;
  connectors: readonly string[];
  truck: boolean;
}): MarkSize {
  if (!site.truck) return "ctx";
  if (site.vehicleClass !== "HD") return "md";
  return site.connectors.includes("MCS") || site.maxKw >= 1000 ? "mw" : "hd";
}
