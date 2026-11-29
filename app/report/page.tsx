import { cacheLife, cacheTag } from "next/cache";
import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";
import { ClassMix } from "@/components/overview/class-mix";
import { Further } from "@/components/overview/further";
import { Growth } from "@/components/overview/growth";
import { HeavySites } from "@/components/overview/heavy-sites";
import { Megawatt } from "@/components/overview/megawatt";
import { Networks } from "@/components/overview/networks";
import { PlannedDates, PlannedTable } from "@/components/overview/planned";
import { Where } from "@/components/overview/where";
import { loadDataset } from "@/lib/data/load";
import { computeOverview, formatShare, type Overview } from "@/lib/data/overview";
import { DATASET_TAG } from "@/lib/data/queries";
import { formatNumber } from "@/lib/format";

/** Everything the report shows, derived once per snapshot. */
async function getOverview(): Promise<Overview> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  return computeOverview(await loadDataset());
}

export const metadata: Metadata = {
  title: "The state of truck charging",
  description:
    "What federal station records say about fast charging for medium- and heavy-duty trucks in the United States, figure by figure.",
};

export default async function ReportPage() {
  const overview = await getOverview();
  const { mix } = overview;
  const trucks = mix.HD + mix.MD;

  return (
    <Page>
      <PageHeader
        title="The state of truck charging"
        lede={
          <>
            Federal records mark {formatNumber(trucks)} of the {formatNumber(mix.total)} open public
            fast-charging sites for medium- or heavy-duty trucks, and {formatNumber(mix.HD)} of those for
            heavy-duty.
            {mix.none > 0
              ? ` ${formatShare(mix.none, mix.total)} of those open sites have no vehicle class on record, so every count here is a floor.`
              : ""}
          </>
        }
      />
      <ClassMix overview={overview} />
      <Where overview={overview} />
      <Growth overview={overview} />
      <Networks overview={overview} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Megawatt overview={overview} />
        <PlannedDates overview={overview} />
      </div>
      <PlannedTable overview={overview} />
      <HeavySites overview={overview} />
      <Further />
    </Page>
  );
}
