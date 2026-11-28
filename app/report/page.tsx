import { cacheLife, cacheTag } from "next/cache";
import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";
import { ClassMix } from "@/components/overview/class-mix";
import { Further } from "@/components/overview/further";
import { Growth } from "@/components/overview/growth";
import { HeavySites } from "@/components/overview/heavy-sites";
import { Megawatt } from "@/components/overview/megawatt";
import { Networks } from "@/components/overview/networks";
import { Planned } from "@/components/overview/planned";
import { Where } from "@/components/overview/where";
import { loadDataset } from "@/lib/data/load";
import { computeOverview, type Overview } from "@/lib/data/overview";
import { DATASET_TAG } from "@/lib/data/queries";

/** Everything below the hero, derived once per snapshot. */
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

  return (
    <>
      <Page>
        <PageHeader
          title="The state of truck charging"
          lede="What federal station records say about fast charging for medium- and heavy-duty trucks, figure by figure. Every number is computed from the current snapshot."
        />
      </Page>
      <ClassMix overview={overview} />
      <Where overview={overview} />
      <Growth overview={overview} />
      <Networks overview={overview} />
      <Megawatt overview={overview} />
      <Planned overview={overview} />
      <HeavySites overview={overview} />
      <Further />
    </>
  );
}
