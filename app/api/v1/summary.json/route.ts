import { connection } from "next/server";
import { SOURCE } from "@/lib/data/export";
import { getSummary } from "@/lib/data/queries";
import { SITE } from "@/lib/site";
import { apiJson, preflight } from "../_lib/respond";

/** GET /api/v1/summary.json: the counts the front page is built from. */
export async function GET() {
  await connection();
  const summary = await getSummary();
  return apiJson({
    asOf: summary.date,
    source: SOURCE,
    links: {
      source: SITE.source.url,
      fieldDefinitions: "https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/",
      method: `${SITE.repo}/blob/main/lib/data/README.md`,
      api: `${SITE.url}/llms.txt`,
    },
    summary,
  });
}

export function OPTIONS() {
  return preflight();
}
