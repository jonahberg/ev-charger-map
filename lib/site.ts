/** Names, links and copy shared by every page. Change the product name here only. */
export const SITE = {
  name: "ChargeFleet",
  tagline: "Truck charging in the United States, counted daily",
  description:
    "Where medium- and heavy-duty trucks can fast-charge in the United States, counted every day from the U.S. Department of Energy's station records.",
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
  },
} as const;

export const NAV = [
  { href: "/", label: "Overview" },
  { href: "/map", label: "Map" },
  { href: "/report", label: "Report" },
  { href: "/states", label: "States" },
  { href: "/corridors", label: "Corridors" },
  { href: "/methodology", label: "Methodology" },
  { href: "/data", label: "Data" },
] as const;

/** Pages that live under a nav item without sharing its path: a site page belongs to the map. */
const NAV_SECTIONS: Record<string, string[]> = { "/map": ["/sites"] };

/**
 * How a nav link relates to the current path: "page" when it is the page,
 * "true" when the page sits inside its section (a state under States), or
 * undefined. Goes straight into aria-current.
 */
export function navCurrent(href: string, pathname: string | null): "page" | "true" | undefined {
  if (!pathname) return undefined;
  if (pathname === href) return "page";
  const sections = [href, ...(NAV_SECTIONS[href] ?? [])].filter((section) => section !== "/");
  if (sections.some((section) => pathname.startsWith(`${section}/`))) return "true";
  return undefined;
}
