import Link from "next/link";
import { Suspense } from "react";
import { HubBoard, HubBoardFromUrl } from "@/components/hubs/hub-board";
import { Page, PageHeader } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { DEFAULT_FILTER } from "@/lib/hubs/filter";
import { getBoard } from "./data";

/** Hubs: the sentence that counts them, the filters, the map and the list. */
export default async function HubsPage() {
  const { rows, counts, sentence } = await getBoard();
  return (
    <Page>
      <PageHeader
        title="Where electric trucks can charge"
        lede={sentence}
        actions={
          <>
            <Link href="/download" className={buttonClass("outline")}>
              Download the list
            </Link>
            <Link href="/routes" className={buttonClass("solid")}>
              Check a route
            </Link>
          </>
        }
      />
      {/* The prerendered page shows the default filter; a linked filter takes over in the browser. */}
      <Suspense fallback={<HubBoard rows={rows} counts={counts} filter={DEFAULT_FILTER} />}>
        <HubBoardFromUrl rows={rows} counts={counts} />
      </Suspense>
    </Page>
  );
}
