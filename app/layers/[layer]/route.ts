import { getLampLayer, LAMP_LAYERS, type LampLayer } from "@/lib/data/lamps";
import { getDustPath } from "@/lib/data/queries";
import { insideUsa, USA_HEIGHT, USA_WIDTH, usaOutline } from "@/lib/geo/usa";
import { boardCells } from "@/lib/hubs/map";

/**
 * Static SVG layers of the US map. Pages paint them with CSS masks, so each
 * layer takes its color from the page's theme and is fetched once, off the
 * critical path, instead of riding in every page's HTML.
 *
 * `hub-board` is every land cell as an unlit lamp: the board the hub map
 * lights its lamps on.
 */
const OUTLINE_LAYERS = ["land", "borders", "dust"] as const;
const HUB_LAYERS = ["hub-board"] as const;
const LAYERS = [...OUTLINE_LAYERS, ...HUB_LAYERS, ...LAMP_LAYERS];
type Layer = (typeof LAYERS)[number];

export function generateStaticParams() {
  return LAYERS.map((layer) => ({ layer: `${layer}.svg` }));
}

async function body(layer: Layer): Promise<string> {
  if (layer === "hub-board") {
    return boardCells(insideUsa, USA_WIDTH, USA_HEIGHT)
      .map((cell) => `<circle cx="${cell.x}" cy="${cell.y}" r="1.05"/>`)
      .join("");
  }
  if ((LAMP_LAYERS as readonly string[]).includes(layer)) return getLampLayer(layer as LampLayer);
  if (layer === "dust") {
    return `<path d="${await getDustPath()}" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/>`;
  }
  const outline = usaOutline();
  return layer === "land"
    ? `<path d="${outline.nation}" fill="#000"/>`
    : `<path d="${outline.borders}" fill="none" stroke="#000" stroke-width="0.6" stroke-linejoin="round"/>`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ layer: string }> }) {
  const name = (await params).layer.replace(/\.svg$/, "") as Layer;
  if (!LAYERS.includes(name)) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${USA_WIDTH} ${USA_HEIGHT}">${await body(name)}</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
}
