import { preflight } from "../_lib/respond";
import { hubList } from "../hubs/_lib/list";

/** GET /api/v1/hubs.geojson?status=&access= */
export function GET(request: Request) {
  return hubList(request, "geojson");
}

export function OPTIONS() {
  return preflight();
}
