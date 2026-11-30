import type { Metadata } from "next";
import { Suspense } from "react";
import { Figure } from "@/components/federal/figure";
import { HubTable, HubTableView } from "@/components/federal/hub-table";
import { SignedSites } from "@/components/federal/signed-sites";
import { withTerms } from "@/components/shell/term";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { SIGNS_NOTE } from "@/lib/hubs/federal-summary";
import { getFederalPage } from "./data";

const TITLE = "What federal records miss about truck charging";

export const metadata: Metadata = {
  title: TITLE,
  description:
    "Which open truck charging hubs the federal station locator lists, which it still shows as planned or misses, and how few of the sites it lists for trucks show any sign of serving them.",
  alternates: { canonical: "/federal-records" },
};

/** For a reader who relies on the federal station locator: what it lists, gets wrong or misses, hub by hub. */
export default async function FederalRecordsPage() {
  const page = await getFederalPage();
  const table = { rows: page.rows, filters: page.filters, total: page.open };

  return (
    <Page>
      <PageHeader title={TITLE} lede={page.opening} />

      <div className="grid gap-4 md:grid-cols-2">
        <Figure
          value={page.marked.withSign}
          of={page.marked.marked}
          note={withTerms(SIGNS_NOTE, new Set())}
          action={page.marked.sites.length ? <SignedSites sites={page.marked.sites} /> : null}
        >
          sites listed for trucks that show a sign
        </Figure>
        <Figure value={page.mediumDuty.fromBlanket} of={page.mediumDuty.marked} note={page.mediumDuty.rule}>
          medium-duty listings from networks listing nearly all sites
        </Figure>
      </div>

      <Card className="pt-5 pb-1" id="hubs">
        <CardTitle title="Hub by hub" className="mb-4 px-5" />
        <Suspense fallback={<HubTableView {...table} />}>
          <HubTable {...table} />
        </Suspense>
      </Card>
    </Page>
  );
}
