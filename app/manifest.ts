import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Lets people add the site to a home screen or install it; it opens like a reference app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name}: ${SITE.tagline}`,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME.background,
    theme_color: THEME.background,
    categories: ["reference", "utilities", "navigation"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/apple-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

/** The page color of the default theme, for the splash screen and title bar. */
const THEME = { background: "#0a0a0a" };
