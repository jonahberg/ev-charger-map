import { preflight } from "../_lib/respond";
import { hubList } from "../hubs/_lib/list";

/** GET /api/v1/hubs.csv?status=&access= */
export function GET(request: Request) {
  return hubList(request, "csv");
}

export function OPTIONS() {
  return preflight();
}
