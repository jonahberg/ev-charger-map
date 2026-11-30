import { insideUsa, USA_HEIGHT, USA_WIDTH } from "@/lib/geo/usa";
import { boardCells } from "@/lib/hubs/map";

/**
 * Static SVG layers of the US map. Pages paint them with CSS masks, so each
 * layer takes its color from the page's theme and is fetched once, off the
 * critical path, instead of riding in every page's HTML.
 *
 * `hub-board` is every land cell as an unlit lamp: the board the hub map
 * lights its lamps on.
 */
const LAYERS = ["hub-board"] as const;
type Layer = (typeof LAYERS)[number];

export function generateStaticParams() {
  return LAYERS.map((layer) => ({ layer: `${layer}.svg` }));
}

function body(): string {
  return boardCells(insideUsa, USA_WIDTH, USA_HEIGHT)
    .map((cell) => `<circle cx="${cell.x}" cy="${cell.y}" r="1.05"/>`)
    .join("");
}

export async function GET(_request: Request, { params }: { params: Promise<{ layer: string }> }) {
  const name = (await params).layer.replace(/\.svg$/, "") as Layer;
  if (!LAYERS.includes(name)) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${USA_WIDTH} ${USA_HEIGHT}">${body()}</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
}
