import { getSummary } from "@/lib/data/queries";
import { datasetJsonLd } from "@/lib/seo";
import { JsonLd } from "./json-ld";

/**
 * The home page's schema.org Dataset. Mount it once in app/page.tsx; it reads
 * the cached summary, so it adds no work to the page.
 */
export async function DatasetJsonLd() {
  const summary = await getSummary();
  const blankShare = summary.open.total ? summary.open.none / summary.open.total : 0;
  return <JsonLd data={datasetJsonLd(summary.date, blankShare)} />;
}
