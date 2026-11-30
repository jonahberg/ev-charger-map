import { preflight } from "../_lib/respond";
import { hubList } from "../hubs/_lib/list";

/** GET /api/v1/hubs.json?status=&access=&state=&operator=&megawatt=&megawatt_tesla_only=&pull_through=&min_kw=&near= */
export function GET(request: Request) {
  return hubList(request, "json");
}

export function OPTIONS() {
  return preflight();
}
