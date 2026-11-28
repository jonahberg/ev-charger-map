import { CORRIDOR_LAYERS, corridorLayerBody, type CorridorLayer } from "@/lib/corridors/layers";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/usa";

/**
 * Static SVG layers of the federal freight corridors (one per phase) and hub
 * areas, painted on the corridor map through CSS masks like /layers/*.svg.
 */
export function generateStaticParams() {
  return CORRIDOR_LAYERS.map((layer) => ({ layer: `${layer}.svg` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ layer: string }> }) {
  const name = (await params).layer.replace(/\.svg$/, "") as CorridorLayer;
  if (!CORRIDOR_LAYERS.includes(name)) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${USA_WIDTH} ${USA_HEIGHT}">${corridorLayerBody(name)}</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
}
