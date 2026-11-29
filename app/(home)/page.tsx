import Link from "next/link";
import { Suspense } from "react";
import { HubBoard, HubBoardFromUrl } from "@/components/hubs/hub-board";
import { Page, PageHeader } from "@/components/page";
import { withTerms } from "@/components/shell/term";
import { buttonClass } from "@/components/ui/button";
import { getBoard } from "./data";

/** Hubs: the sentence that counts them, the filters, the list, the map and two tallies. */
export default async function HubsPage() {
  const { rows, sentence } = await getBoard();
  return (
    <Page>
      <PageHeader
        title="Where electric trucks can charge"
        // "Reported" first appears here, so it links to its line on /method here.
        lede={withTerms(sentence, new Set())}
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
      {/* The prerendered page shows the plain view; a linked view takes over in the browser. */}
      <Suspense fallback={<HubBoard rows={rows} />}>
        <HubBoardFromUrl rows={rows} />
      </Suspense>
    </Page>
  );
}
