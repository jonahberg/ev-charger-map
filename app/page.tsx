import { cacheLife, cacheTag } from "next/cache";
import { Hero } from "@/components/hero/hero";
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

export default async function OverviewPage() {
  const overview = await getOverview();

  return (
    <>
      <Hero />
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
