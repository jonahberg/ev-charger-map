import "server-only";
import { connection } from "next/server";
import {
  HUB_QUERY_PARAMS,
  HUB_QUERY_VALUES,
  filterHubs,
  hubsCsv,
  hubsGeoJson,
  hubsJson,
  parseHubQuery,
  type HubPayloadMeta,
} from "@/lib/hubs/export";
import { placeBySlug } from "@/lib/hubs/place-index";
import { federalAsOf, getCheckedDate, getFederalRecords, getHubs } from "@/lib/hubs/queries";
import { sameOperator } from "@/lib/hubs/view";
import { SITE } from "@/lib/site";
import { CSV_TYPE, GEOJSON_TYPE, JSON_TYPE, apiError, apiStream } from "../../_lib/respond";

export type HubFormat = "json" | "csv" | "geojson";

/** The list, what each hub's reviewed federal records say, and the dates every payload carries. */
export async function hubData() {
  const [hubs, federal, checked] = await Promise.all([getHubs(), getFederalRecords(), getCheckedDate()]);
  const meta: HubPayloadMeta = {
    checked,
    asOf: await federalAsOf(checked, federal.date),
    base: SITE.url.replace(/\/$/, ""),
  };
  return { hubs, facts: federal.facts, meta };
}

/**
 * GET /api/v1/hubs.{json,csv,geojson}?status=&access=&state=&operator=&megawatt=&megawatt_tesla_only=
 * &pull_through=&min_kw=&near=. Any other parameter is a 400 that names it.
 */
export async function hubList(request: Request, format: HubFormat): Promise<Response> {
  await connection();
  const parsed = parseHubQuery(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return apiError(400, parsed.error, { allowed: HUB_QUERY_VALUES, parameters: HUB_QUERY_PARAMS });
  }
  const { query } = parsed;

  const { hubs, facts, meta } = await hubData();
  if (query.operator && !hubs.some((hub) => sameOperator(hub.operator, query.operator ?? ""))) {
    const operators = [...new Set(hubs.map((hub) => hub.operator))].sort((a, b) => a.localeCompare(b));
    return apiError(400, `No operator on the list is called "${query.operator.slice(0, 40)}".`, {
      allowed: { operator: operators },
    });
  }
  const place = query.near ? placeBySlug(query.near) : null;
  if (query.near && !place) {
    return apiError(400, `No census place has the slug "${query.near}". Slugs read like los-angeles-ca.`);
  }
  const kept = filterHubs(hubs, query, place);

  if (format === "csv") {
    return apiStream([hubsCsv(kept, meta, facts)], CSV_TYPE, {
      "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.csv"`,
    });
  }
  if (format === "geojson") {
    return apiStream([hubsGeoJson(kept, meta, query, facts)], GEOJSON_TYPE, {
      "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.geojson"`,
    });
  }
  return apiStream([hubsJson(kept, meta, query, facts)], JSON_TYPE, {
    "Content-Disposition": `inline; filename="chargefleet-hubs-${meta.checked}.json"`,
  });
}
