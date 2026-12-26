import { formatDate } from "@/lib/format";
import { stationUrl } from "@/lib/hubs/federal-detail";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { noTrailers, NO_TRAILERS_LABEL } from "@/lib/hubs/stats";
import type { Hub } from "@/lib/hubs/types";
import { absoluteUrl, SITE } from "@/lib/site";
import { hubSentence } from "./hub-words";

/** Use the same target as mapsUrl. A city center is never a hub address or a pin to copy. */
export function hubLocation(hub: Hub) {
  const place = `${hub.city}, ${hub.state}`;
  const point =
    hub.coordsFrom !== "city" && hub.lat !== null && hub.lng !== null
      ? { latitude: hub.lat, longitude: hub.lng }
      : null;
  const address = hub.street ? `${hub.street}, ${place}` : null;
  const coordinates = point ? `${point.latitude}, ${point.longitude}` : null;
  return { place, point, address, coordinates };
}

/** A citation names the exact record, its status and its own review date, not the list's latest date. */
export function hubCitation(hub: Hub) {
  const status = STATUS_LABEL[hub.status];
  const finding =
    hub.confidence === "reported"
      ? `Reported ${hub.status === "open" ? "" : "as "}${status.toLowerCase()}`
      : status;
  return `${SITE.author.name}. “${hub.name}.” ${SITE.name}. ${hub.city}, ${hub.state}. ${finding}. Checked ${formatDate(hub.checked, "long")}. ${absoluteUrl(`/hubs/${hub.slug}`)}`;
}

export function hubDescription(hub: Hub) {
  const restriction = noTrailers(hub) ? ` ${NO_TRAILERS_LABEL}.` : "";
  return `${hubSentence(hub)} ${ACCESS_LABEL[hub.access]}.${restriction}`;
}

/** Describe the reference page, without implying a planned hub is a business open to the public. */
export function hubWebPage(hub: Hub, records: readonly { id: number }[]) {
  const { point } = hubLocation(hub);
  const url = absoluteUrl(`/hubs/${hub.slug}`);
  const citations = [...hub.sources.map((source) => source.url), ...records.map(({ id }) => stationUrl(id))];
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url,
    name: hub.name,
    description: hubDescription(hub),
    lastReviewed: hub.checked,
    author: { "@type": "Person", name: SITE.author.name, url: SITE.author.url },
    isPartOf: { "@type": "WebSite", name: SITE.name, url: absoluteUrl("/") },
    citation: [...new Set(citations)].map((source) => ({ "@type": "CreativeWork", url: source })),
    about: {
      "@type": "Place",
      name: hub.name,
      address: {
        "@type": "PostalAddress",
        ...(hub.street ? { streetAddress: hub.street } : {}),
        addressLocality: hub.city,
        addressRegion: hub.state,
        addressCountry: "US",
      },
      ...(point ? { geo: { "@type": "GeoCoordinates", ...point } } : {}),
    },
  };
}
