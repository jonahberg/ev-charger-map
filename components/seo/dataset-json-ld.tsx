import { getCheckedDate } from "@/lib/hubs/queries";
import { absoluteUrl } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { JsonLd } from "./json-ld";

/** The hub list as a schema.org Dataset, with its three downloads. Built from the site's own facts only. */
export function hubsDatasetJsonLd(checked: string): object {
  const download = (path: string, encodingFormat: string) => ({
    "@type": "DataDownload",
    encodingFormat,
    contentUrl: absoluteUrl(path),
  });
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": absoluteUrl("/download"),
    name: `${SITE.name}: ${SITE.tagline}`,
    description: `${SITE.description} ${SITE.name} is an independent project, not affiliated with the ${SITE.source.agency}.`,
    url: absoluteUrl("/download"),
    sameAs: absoluteUrl("/"),
    creator: { "@type": "Person", name: SITE.author.name, url: SITE.author.url },
    isAccessibleForFree: true,
    dateModified: checked,
    inLanguage: "en-US",
    spatialCoverage: { "@type": "Place", name: "United States" },
    keywords: [
      "electric trucks",
      "truck charging",
      "medium-duty trucks",
      "heavy-duty trucks",
      "megawatt charging",
    ],
    variableMeasured: [
      "Status",
      "Access",
      "Chargers",
      "Pull-through",
      "Street address and coordinates",
      "Sources and date checked",
      "Federal station record label",
    ],
    distribution: [
      download("/api/v1/hubs.csv", "text/csv"),
      download("/api/v1/hubs.json", "application/json"),
      download("/api/v1/hubs.geojson", "application/geo+json"),
    ],
  };
}

/** Mount once, on /download. It reads the cached checked date, so it adds no work to the page. */
export async function DatasetJsonLd() {
  return <JsonLd data={hubsDatasetJsonLd(await getCheckedDate())} />;
}
