import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/page";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <Page>
      <PageHeader
        title="There is no page at this address"
        lede="The link may be mistyped, or the page may have moved. A site that has left the federal records no longer has a page here."
      >
        <p className="mt-4 max-w-[64ch] text-ink-2">
          Search, at the top of every page, finds any state or site that federal records mark for trucks.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={buttonClass("solid")}>
            Go to the overview
          </Link>
          <Link href="/map" className={buttonClass("outline")}>
            Open the map
          </Link>
          <Link href="/states" className={buttonClass("outline")}>
            Browse by state
          </Link>
        </div>
      </PageHeader>
    </Page>
  );
}
