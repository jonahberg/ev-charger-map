import type { Metadata } from "next";
import { Suspense } from "react";
import { Figure } from "@/components/federal/figure";
import { HubTable, HubTableView } from "@/components/federal/hub-table";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { getFederalPage } from "./data";

const TITLE = "What federal records miss about truck charging";

/* One sentence, and no number a figure already shows. */
const LEDE =
  "Here is what the federal station locator lists, marks wrongly or misses for each open hub, and where its marks for trucks come from.";

export const metadata: Metadata = {
  title: TITLE,
  description: LEDE,
  alternates: { canonical: "/federal-records" },
};

/** For a reader who relies on the federal station locator: what it lists, marks wrongly or misses, hub by hub. */
export default async function FederalRecordsPage() {
  const page = await getFederalPage();
  const table = { rows: page.rows, filters: page.filters, total: page.open };

  return (
    <Page>
      <PageHeader title={TITLE} lede={LEDE} />

      <div className="grid gap-4 md:grid-cols-3">
        <Figure value={page.listed} of={page.open} tone="hd">
          open hubs appear in federal records
        </Figure>
        <Figure value={page.marked.withSign} of={page.marked.marked}>
          sites marked for trucks show any sign of serving them
        </Figure>
        <Figure value={page.mediumDuty.fromBlanket} of={page.mediumDuty.marked} note={page.mediumDuty.rule}>
          {page.mediumDuty.line}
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
