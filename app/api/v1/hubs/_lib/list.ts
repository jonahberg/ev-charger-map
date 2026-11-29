import "server-only";
import { connection } from "next/server";
import {
  HUB_QUERY_VALUES,
  filterHubs,
  hubsCsv,
  hubsGeoJson,
  hubsJson,
  parseHubQuery,
  type HubPayloadMeta,
} from "@/lib/hubs/export";
import { getCheckedDate, getFederalCheck, getHubs } from "@/lib/hubs/queries";
import { SITE } from "@/lib/site";
import { CSV_TYPE, GEOJSON_TYPE, JSON_TYPE, apiError, apiStream } from "../../_lib/respond";

export type HubFormat = "json" | "csv" | "geojson";

/** The list, its federal labels and the dates every payload carries. */
export async function hubData() {
  const [hubs, federal, checked] = await Promise.all([getHubs(), getFederalCheck(), getCheckedDate()]);
  const meta: HubPayloadMeta = { checked, federalAsOf: federal.date, base: SITE.url.replace(/\/$/, "") };
  return { hubs, labels: federal.labels, meta };
}

/** GET /api/v1/hubs.{json,csv,geojson}?status=&access= */
export async function hubList(request: Request, format: HubFormat): Promise<Response> {
  await connection();
  const parsed = parseHubQuery(new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(400, parsed.error, { allowed: HUB_QUERY_VALUES });

  const { hubs, labels, meta } = await hubData();
  const kept = filterHubs(hubs, parsed.query);

  if (format === "csv") {
    return apiStream([hubsCsv(kept, labels, meta)], CSV_TYPE, {
      "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.csv"`,
    });
  }
  if (format === "geojson") {
    return apiStream([hubsGeoJson(kept, labels, meta, parsed.query)], GEOJSON_TYPE, {
      "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.geojson"`,
    });
  }
  return apiStream([hubsJson(kept, labels, meta, parsed.query)], JSON_TYPE, {
    "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.json"`,
  });
}
