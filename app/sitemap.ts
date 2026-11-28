import type { MetadataRoute } from "next";
import { STATE_NAMES } from "@/lib/data/labels";
import { getSummary, getTruckSites } from "@/lib/data/queries";
import { absoluteUrl } from "@/lib/seo";

/**
 * Every page worth indexing: the fixed pages, a page per state and DC, and a
 * page per public truck site. Pages for other sites exist but are left out;
 * they are reachable from the map and the federal IDs. Every entry carries the
 * snapshot date, since that is when the figures on each page last changed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [summary, truckSites] = await Promise.all([getSummary(), getTruckSites()]);
  const lastModified = summary.date;

  const fixed: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/map"), lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/states"), lastModified, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/methodology"), lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/data"), lastModified, changeFrequency: "daily", priority: 0.7 },
  ];

  const states: MetadataRoute.Sitemap = Object.keys(STATE_NAMES)
    .sort()
    .map((code) => ({
      url: absoluteUrl(`/states/${code.toLowerCase()}`),
      lastModified,
      changeFrequency: "daily",
      priority: 0.6,
    }));

  const sites: MetadataRoute.Sitemap = truckSites
    .map((site) => site.id)
    .sort((a, b) => a - b)
    .map((id) => ({
      url: absoluteUrl(`/sites/${id}`),
      lastModified,
      changeFrequency: "daily",
      priority: 0.5,
    }));

  return [...fixed, ...states, ...sites];
}
