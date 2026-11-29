/** Names, links and copy shared by every page. Change the product name here only. */
export const SITE = {
  name: "ChargeFleet",
  tagline: "A checked list of truck charging hubs in the United States",
  description:
    "Truck charging hubs in the United States, each read from its operator's own page or announcement, with the source, the date it was checked and what federal station records say.",
  url: process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000",
  author: { name: "Jonah Berg", url: "https://jonahberg.com" },
  repo: "https://github.com/jonahberg/ev-charger-map",
  issues: "https://github.com/jonahberg/ev-charger-map/issues",
  source: {
    name: "Alternative Fuels Data Center",
    agency: "U.S. Department of Energy",
    url: "https://afdc.energy.gov/stations",
    /** The station API's field reference, which /method quotes; checked November 2026. */
    fieldDocs: "https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/",
  },
} as const;

/** A path on this site as a full address, for the sitemap, robots.txt and JSON-LD. */
export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).toString();
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so no value can close the tag. */
export function jsonLdHtml(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const NAV = [
  { href: "/", label: "Hubs" },
  { href: "/routes", label: "Routes" },
  { href: "/federal-records", label: "Federal records" },
  { href: "/download", label: "Download" },
] as const;

/** Pages that live under a nav item without sharing its path: a hub page belongs to Hubs. */
const NAV_SECTIONS: Record<string, string[]> = { "/": ["/hubs"] };

/**
 * How a nav link relates to the current path: "page" when it is the page,
 * "true" when the page sits inside its section (an interstate under Routes),
 * or undefined. Goes straight into aria-current.
 */
export function navCurrent(href: string, pathname: string | null): "page" | "true" | undefined {
  if (!pathname) return undefined;
  if (pathname === href) return "page";
  const sections = [href, ...(NAV_SECTIONS[href] ?? [])].filter((section) => section !== "/");
  if (sections.some((section) => pathname.startsWith(`${section}/`))) return "true";
  return undefined;
}
