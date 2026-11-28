import { preflight } from "../_lib/respond";
import { siteList } from "../_lib/sites";

export function GET(request: Request) {
  return siteList(request, "csv");
}

export function OPTIONS() {
  return preflight();
}
