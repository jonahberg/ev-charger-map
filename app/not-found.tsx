import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/page";
import { PageMissing } from "@/components/shell/page-missing";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <Page>
      <PageMissing />
      <PageHeader
        title="There is no page at this address"
        lede="The link may be mistyped, or the page may have moved."
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={buttonClass("solid")}>
            Go to the hub list
          </Link>
          <Link href="/routes" className={buttonClass("outline")}>
            Check a route
          </Link>
        </div>
      </PageHeader>
    </Page>
  );
}
