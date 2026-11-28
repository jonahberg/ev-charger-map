import type { Metadata } from "next";
import { Suspense } from "react";
import { Finder } from "@/components/finder/finder";
import { getTruckSites } from "@/lib/data/queries";
import { getFinderMeta } from "@/lib/finder/server";

export const metadata: Metadata = {
  title: "Map of truck charging sites",
  description:
    "Every public fast-charging site that federal records mark for medium- or heavy-duty trucks, with filters, search and downloads.",
};

function Loading() {
  return (
    <div className="grid h-[calc(100dvh-4.25rem)] min-h-[30rem] place-items-center bg-land">
      <p className="note border border-line-strong bg-panel px-3 py-2 text-ink-2" role="status">
        Loading the map
      </p>
    </div>
  );
}

export default async function MapPage() {
  const [stations, meta] = await Promise.all([getTruckSites(), getFinderMeta()]);
  return (
    <Suspense fallback={<Loading />}>
      <Finder stations={stations} meta={meta} />
    </Suspense>
  );
}
