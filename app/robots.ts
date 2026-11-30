import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** The whole site, including the data API and llms.txt, is open to crawlers and agents. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
