import "server-only";
import { connection } from "next/server";
import {
  QUERY_VALUES,
  SOURCE,
  filterSites,
  parseSiteQuery,
  sitesCsvChunks,
  sitesGeoJsonChunks,
  sitesJsonChunks,
} from "@/lib/data/export";
import { loadDataset } from "@/lib/data/load";
import { CSV_TYPE, GEOJSON_TYPE, JSON_TYPE, apiError, apiStream } from "./respond";

export type SiteFormat = "json" | "csv" | "geojson";

/** GET /api/v1/sites.{json,csv,geojson}?class=&state=&status=&access= */
export async function siteList(request: Request, format: SiteFormat): Promise<Response> {
  await connection();
  const parsed = parseSiteQuery(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return apiError(400, parsed.error, {
      allowed: { ...QUERY_VALUES, state: "two-letter code, for example TX" },
    });
  }

  const dataset = await loadDataset();
  const { query } = parsed;
  const sites = filterSites(dataset.stations, query);
  const meta = { asOf: dataset.date, source: SOURCE };

  if (format === "csv") {
    const filename = `chargefleet-sites-${query.class}-${(query.state ?? "us").toLowerCase()}-${dataset.date}.csv`;
    return apiStream(sitesCsvChunks(sites, meta), CSV_TYPE, {
      "Content-Disposition": `inline; filename="${filename}"`,
    });
  }
  if (format === "geojson") return apiStream(sitesGeoJsonChunks(sites, meta, query), GEOJSON_TYPE);
  return apiStream(sitesJsonChunks(sites, meta, query), JSON_TYPE);
}
