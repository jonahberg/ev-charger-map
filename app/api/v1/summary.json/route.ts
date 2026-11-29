import { connection } from "next/server";
import { FEDERAL_LABEL } from "@/lib/hubs/federal";
import { KIND_ORDER, openHubCheck } from "@/lib/hubs/federal-summary";
import { countHubs, hubCounts } from "@/lib/hubs/stats";
import { HUB_ACCESS } from "@/lib/hubs/types";
import { SITE } from "@/lib/site";
import { apiJson, preflight } from "../_lib/respond";
import { hubData } from "../hubs/_lib/list";

/**
 * GET /api/v1/summary.json: the hub list in counts. Every count of hubs says
 * how many are confirmed by a first-hand source and how many are reported in
 * the press alone. The federal counts are over open hubs.
 */
export async function GET() {
  await connection();
  const { hubs, labels, meta } = await hubData();
  const counts = hubCounts(hubs);
  const federal = openHubCheck(hubs, labels);
  const api = `${meta.base}/api/v1`;

  return apiJson({
    checked: meta.checked,
    federalAsOf: meta.federalAsOf,
    hubs: { all: counts.all, open: counts.open, building: counts.building, announced: counts.announced },
    access: Object.fromEntries(
      HUB_ACCESS.map((access) => [access, countHubs(hubs, (hub) => hub.access === access)]),
    ),
    federal: {
      open: federal.open,
      listed: federal.listed,
      labels: Object.fromEntries(
        KIND_ORDER.map((kind) => [kind, { label: FEDERAL_LABEL[kind], count: federal.byKind[kind] }]),
      ),
    },
    links: {
      hubs: `${api}/hubs.json`,
      csv: `${api}/hubs.csv`,
      geojson: `${api}/hubs.geojson`,
      method: `${meta.base}/method`,
      federalRecords: `${meta.base}/federal-records`,
      llms: `${meta.base}/llms.txt`,
      source: SITE.repo,
    },
  });
}

export function OPTIONS() {
  return preflight();
}
