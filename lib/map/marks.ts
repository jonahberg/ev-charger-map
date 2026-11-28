import { withAlpha, type Tokens } from "./theme";

/**
 * The map's site marks, drawn as square images in the page's tokens: amber
 * heavy-duty squares with a soft glow (larger for megawatt sites), small blue
 * medium-duty squares, hollow squares for planned sites, and square rings for
 * the hovered and selected site. Regenerated whenever the color scheme changes.
 */
export type MarkSize = "mw" | "hd" | "md" | "ctx";

/** Side of each mark in CSS pixels. */
export const MARK_PX: Record<MarkSize, number> = { mw: 14, hd: 10, md: 5, ctx: 4 };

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

/** A filled square with a hairline ring of paper around it, and an optional glow. */
function filled(
  id: string,
  side: number,
  color: string,
  ring: number,
  tokens: Tokens,
  ratio: number,
  glow: boolean,
) {
  const pad = glow ? 14 : ring + 1;
  const size = side + pad * 2;
  const context = canvas(size, ratio);
  if (glow) {
    context.shadowColor = withAlpha(color, 0.55);
    context.shadowBlur = 12 * ratio;
    context.fillStyle = withAlpha(color, 0.35);
    context.fillRect(pad, pad, side, side);
    context.shadowColor = "transparent";
    context.shadowBlur = 0;
  }
  context.fillStyle = tokens.paper;
  context.fillRect(pad - ring, pad - ring, side + ring * 2, side + ring * 2);
  context.fillStyle = color;
  context.fillRect(pad, pad, side, side);
  return image(id, context, ratio);
}

/** A hollow square: paper inside, a border in the class color. */
function hollow(id: string, side: number, color: string, border: number, tokens: Tokens, ratio: number) {
  const pad = 2;
  const context = canvas(side + pad * 2, ratio);
  context.fillStyle = tokens.paper;
  context.fillRect(pad - 1, pad - 1, side + 2, side + 2);
  context.fillStyle = color;
  context.fillRect(pad, pad, side, side);
  context.fillStyle = tokens.paper;
  context.fillRect(pad + border, pad + border, side - border * 2, side - border * 2);
  return image(id, context, ratio);
}

/** A square outline drawn `gap` pixels outside a mark of the given side. */
function ring(id: string, side: number, gap: number, width: number, color: string, ratio: number) {
  const outer = side + (gap + width) * 2;
  const context = canvas(outer + 2, ratio);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.strokeRect(1 + width / 2, 1 + width / 2, outer - width, outer - width);
  return image(id, context, ratio);
}

export function markImages(tokens: Tokens, ratio: number): MarkImage[] {
  const images = [
    filled("cf-mw", MARK_PX.mw, tokens.hd, 2, tokens, ratio, true),
    filled("cf-hd", MARK_PX.hd, tokens.hd, 2, tokens, ratio, true),
    filled("cf-md", MARK_PX.md, tokens.md, 1, tokens, ratio, false),
    hollow("cf-mw-planned", MARK_PX.mw, tokens.hd, 1.5, tokens, ratio),
    hollow("cf-hd-planned", MARK_PX.hd, tokens.hd, 1.5, tokens, ratio),
    hollow("cf-md-planned", MARK_PX.md, tokens.md, 1, tokens, ratio),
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

/** Which mark a truck site gets. */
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
