import Link from "next/link";
import { Page, PageHeader } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export default function SiteNotFound() {
  return (
    <Page>
      <PageHeader
        title="No site with that ID"
        lede={`${SITE.name} has no record with this ID in its copy of the federal data. The site may have closed, or the ID may be mistyped. Site IDs are the ones the Alternative Fuels Data Center uses.`}
      >
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/map" className={buttonClass("solid")}>
            Open the map
          </Link>
          <a href={SITE.source.url} className={buttonClass("outline")}>
            Search the federal station locator
          </a>
        </div>
      </PageHeader>
    </Page>
  );
}
