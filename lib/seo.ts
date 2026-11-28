/**
 * Search and sharing metadata: page descriptions and schema.org JSON-LD.
 * JSON-LD here only states what the federal record or the site itself says;
 * there are no ratings, and opening hours stay out because AFDC publishes them
 * as free text.
 */
import { networkName, STATE_NAMES, STATUS_LABEL, VEHICLE_CLASS_LABEL } from "./data/labels";
import type { Station } from "./data/types";
import { formatDate, formatPower, plural } from "./format";
import { SITE } from "./site";

export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).toString();
}

/** The AFDC pages the methodology quotes, checked November 2026. */
export const AFDC_LINKS = {
  fieldDocs: "https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/",
  dataFormat: "https://afdc.energy.gov/data_download/alt_fuel_stations_format",
  networks: "https://afdc.energy.gov/stations/charging-networks",
  releaseNotes: "https://afdc.energy.gov/stations/release-notes",
  aboutTheData: "https://afdc.energy.gov/stations#/find/nearest?show_about=true",
  locator: "https://afdc.energy.gov/stations",
} as const;

export function afdcRecordUrl(id: number): string {
  return `https://afdc.energy.gov/stations#/station/${id}`;
}

/** AFDC's "Report a change" form for one station record. */
export function afdcReportUrl(id: number): string {
  return `https://afdc.energy.gov/stations#/station/${id}/edit`;
}

/** A ready-to-paste citation for the site's figures as of one snapshot. */
export function citationText(snapshotDate: string, path = "/"): string {
  return `${SITE.name}, built by ${SITE.author.name}. Public fast-charging sites in the United States and the vehicle class their federal records give, from the ${SITE.source.agency}'s ${SITE.source.name} station records, as of ${formatDate(snapshotDate, "long")}. ${absoluteUrl(path)}`;
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so no value can close the tag. */
export function jsonLdHtml(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function sitePlace(station: Pick<Station, "city" | "state">): string {
  return station.city ? `${station.city}, ${station.state}` : (STATE_NAMES[station.state] ?? station.state);
}

const CLASS_PHRASE: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "Federal records say a heavy-duty truck (Class 7–8) can reach this site.",
  MD: "Federal records say a medium-duty truck (Class 3–6) can reach this site.",
  LD: "Federal records mark this site for cars and pickups (Class 1–2).",
  none: "The federal record does not say what size of vehicle can reach this site.",
};

/** A one-paragraph description for search results and link previews. */
export function siteDescription(station: Station): string {
  const power = station.maxKw > 0 ? ` at up to ${formatPower(station.maxKw)}` : "";
  return [
    `${STATUS_LABEL[station.status]} fast-charging site in ${sitePlace(station)}.`,
    CLASS_PHRASE[station.vehicleClass ?? "none"],
    `${plural(station.ports, "fast port")}${power}${station.network ? `, ${networkName(station.network)}` : ""}.`,
  ].join(" ");
}

const AUTHOR = { "@type": "Person", name: SITE.author.name, url: SITE.author.url } as const;

/** A WebPage about a Place, based on the AFDC record. */
export function siteJsonLd(station: Station, snapshotDate: string): object {
  const url = absoluteUrl(`/sites/${station.id}`);
  const properties: { name: string; value: string | number; unitText?: string }[] = [
    { name: "Maximum vehicle class (AFDC)", value: VEHICLE_CLASS_LABEL[station.vehicleClass ?? "none"] },
    { name: "Status (AFDC)", value: STATUS_LABEL[station.status] },
    { name: "DC fast ports", value: station.ports },
  ];
  if (station.maxKw > 0)
    properties.push({ name: "Highest rated DC power", value: station.maxKw, unitText: "kW" });
  if (station.network) properties.push({ name: "Charging network", value: networkName(station.network) });

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": url,
    url,
    name: `${station.name}, ${sitePlace(station)}`,
    description: siteDescription(station),
    dateModified: snapshotDate,
    inLanguage: "en-US",
    isPartOf: { "@type": "WebSite", name: SITE.name, url: absoluteUrl("/") },
    author: AUTHOR,
    isBasedOn: afdcRecordUrl(station.id),
    about: {
      "@type": "Place",
      name: station.name,
      address: {
        "@type": "PostalAddress",
        ...(station.street ? { streetAddress: station.street } : {}),
        ...(station.city ? { addressLocality: station.city } : {}),
        addressRegion: station.state,
        ...(station.zip ? { postalCode: station.zip } : {}),
        addressCountry: "US",
      },
      geo: { "@type": "GeoCoordinates", latitude: station.lat, longitude: station.lng },
      publicAccess: station.access === "public",
      identifier: { "@type": "PropertyValue", propertyID: "AFDC station ID", value: station.id },
      sameAs: afdcRecordUrl(station.id),
      additionalProperty: properties.map((property) => ({ "@type": "PropertyValue", ...property })),
    },
  };
}

/** The home page's Dataset description, pointing at the download endpoints. */
export function datasetJsonLd(snapshotDate: string, blankShare: number): object {
  const download = (path: string, encodingFormat: string) => ({
    "@type": "DataDownload",
    encodingFormat,
    contentUrl: absoluteUrl(path),
  });
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": absoluteUrl("/data"),
    name: `${SITE.name}: public fast-charging sites in the United States, with the vehicle class federal records give`,
    description: `Every public site with DC fast charging in the U.S. Department of Energy's Alternative Fuels Data Center station records, refreshed daily, with the largest vehicle class each record says can physically reach the site (medium-duty is Class 3-6, heavy-duty Class 7-8). The class is blank on ${Math.round(blankShare * 100)}% of records, so counts of truck sites are a floor. ${SITE.name} is an independent project, not affiliated with the Department of Energy.`,
    url: absoluteUrl("/data"),
    sameAs: absoluteUrl("/"),
    creator: AUTHOR,
    isAccessibleForFree: true,
    dateModified: snapshotDate,
    inLanguage: "en-US",
    spatialCoverage: { "@type": "Place", name: "United States" },
    keywords: [
      "electric vehicle charging",
      "DC fast charging",
      "medium-duty trucks",
      "heavy-duty trucks",
      "Alternative Fuels Data Center",
    ],
    variableMeasured: [
      "Maximum vehicle class",
      "Station status",
      "DC fast ports",
      "Rated power (kW)",
      "Connector type",
      "Charging network",
      "Date last confirmed",
    ],
    isBasedOn: {
      "@type": "Dataset",
      name: `${SITE.source.name} station data`,
      url: SITE.source.url,
      publisher: { "@type": "GovernmentOrganization", name: SITE.source.agency },
    },
    distribution: [
      download("/api/v1/sites.csv", "text/csv"),
      download("/api/v1/sites.json", "application/json"),
      download("/api/v1/sites.geojson", "application/geo+json"),
    ],
  };
}
