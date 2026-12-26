import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HubBoard, HubBoardFromUrl } from "@/components/hubs/hub-board";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonClass } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { absoluteUrl, SITE } from "@/lib/site";
import { getBoard } from "./data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE.tagline,
    description: SITE.description,
    url: absoluteUrl("/"),
    type: "website",
    siteName: SITE.name,
  },
};

export default async function HubsPage() {
  const { rows, checked } = await getBoard();
  const props = { rows, base: absoluteUrl("/") };
  return (
    <div className="mx-auto w-full max-w-[98rem] px-4 pb-4 sm:px-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE.name,
          url: absoluteUrl("/"),
          description: SITE.description,
          inLanguage: "en-US",
          creator: { "@type": "Person", name: SITE.author.name, url: SITE.author.url },
          about: {
            "@type": "Dataset",
            "@id": absoluteUrl("/download"),
            name: SITE.tagline,
            url: absoluteUrl("/download"),
          },
        }}
      />
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3 pt-5 pb-4 sm:pt-8 sm:pb-6">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <h1 className="text-display">U.S. truck charging hubs</h1>
          <Link href="/method#checked" className="note flex items-center gap-2 hover:text-ink">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className="size-4" aria-hidden>
              <circle cx="8" cy="8" r="6.3" />
              <path d="M8 4v4l2.5 1.5" strokeLinecap="round" />
            </svg>
            Latest review <time dateTime={checked}>{formatDate(checked)}</time>
          </Link>
        </div>
        <Link href="/routes" className={buttonClass("solid") + " max-md:hidden print:hidden"}>
          <svg
            viewBox="0 0 20 20"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden
          >
            <circle cx="4" cy="5" r="2.5" />
            <circle cx="16" cy="15" r="2.5" />
            <path d="M6 5h7.5a2.5 2.5 0 0 1 0 5h-7a2.5 2.5 0 0 0 0 5H14" />
          </svg>
          Check a route
        </Link>
      </header>
      <Suspense fallback={<HubBoard {...props} />}>
        <HubBoardFromUrl {...props} />
      </Suspense>
    </div>
  );
}
