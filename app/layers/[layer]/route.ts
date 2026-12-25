import { INTERSTATES } from "@/lib/corridors/data";
import { projectUsa, stateShapes, USA_HEIGHT, USA_WIDTH } from "@/lib/geo/usa";
import { LAMP_CELL } from "@/lib/geo/lamps";

const LAYERS = ["hub-board", "states", "roads"] as const;
type Layer = (typeof LAYERS)[number];

export function generateStaticParams() {
  return LAYERS.map((layer) => ({ layer: layer + ".svg" }));
}

/** Thin the centerlines to map resolution. The distance calculations always use the full geometry. */
function roads() {
  return INTERSTATES.routes
    .map((route) => {
      let prev: [number, number] | null = null;
      const path = route.line
        .map(([lng, lat]) => {
          const point = projectUsa(lng, lat);
          if (!point) {
            prev = null;
            return "";
          }
          if (prev && Math.hypot(point[0] - prev[0], point[1] - prev[1]) < 2.5) return "";
          const op = prev ? "L" : "M";
          prev = point;
          return op + point.join(",");
        })
        .join("");
      return `<path d="${path}" fill="none" stroke="white" stroke-width="1.8"/>`;
    })
    .join("");
}

function body(name: Layer) {
  if (name === "roads") return roads();
  const shapes = stateShapes()
    .map((d) => `<path d="${d}" fill-rule="evenodd"/>`)
    .join("");
  if (name === "states")
    return `<g fill="none" stroke="white" stroke-width="1.4" stroke-linejoin="round">${shapes}</g>`;
  // A uniform field of 26-mile dots, clipped to the land. Alpha is tinted by the page palette.
  const c = LAMP_CELL;
  return `<defs><pattern id="field" width="${c}" height="${c}" patternUnits="userSpaceOnUse"><rect width="${c}" height="${c}" fill="white" fill-opacity=".34"/><circle cx="${c / 2}" cy="${c / 2}" r="1.35" fill="white"/></pattern></defs><g fill="url(#field)">${shapes}</g>`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ layer: string }> }) {
  const name = (await params).layer.replace(/\.svg$/, "") as Layer;
  if (!LAYERS.includes(name)) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${USA_WIDTH} ${USA_HEIGHT}">${body(name)}</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
}
