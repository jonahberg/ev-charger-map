import type { MetadataRoute } from "next";
import { ROUTE_IDS } from "@/lib/corridors/data";
import { getCheckedDate, getHubs } from "@/lib/hubs/queries";
import { absoluteUrl } from "@/lib/site";

/**
 * Every page worth indexing: the fixed pages, a page per hub and a page per
 * interstate. Hub pages carry the date the hub was last checked; the rest
 * carry the list's checked date.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [hubs, checked] = await Promise.all([getHubs(), getCheckedDate()]);

  const fixed: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: checked, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/routes"), lastModified: checked, changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/federal-records"), lastModified: checked, changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/download"), lastModified: checked, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/method"), lastModified: checked, changeFrequency: "monthly", priority: 0.6 },
  ];

  const hubPages: MetadataRoute.Sitemap = hubs.map((hub) => ({
    url: absoluteUrl(`/hubs/${hub.slug}`),
    lastModified: hub.checked,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const routes: MetadataRoute.Sitemap = ROUTE_IDS.map((id) => ({
    url: absoluteUrl(`/routes/${id}`),
    lastModified: checked,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  return [...fixed, ...hubPages, ...routes];
}
