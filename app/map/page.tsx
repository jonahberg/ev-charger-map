import type { Metadata } from "next";
import { Suspense } from "react";
import { Finder } from "@/components/finder/finder";
import { getTruckSites } from "@/lib/data/queries";

export const metadata: Metadata = {
  title: "Map of truck charging sites",
  description: "Every public fast-charging site that federal records mark for medium- or heavy-duty trucks.",
};

export default async function MapPage() {
  const sites = await getTruckSites();
  return (
    <Suspense fallback={<div className="h-[calc(100dvh-3.5rem-1px)] min-h-[32rem] bg-land" />}>
      <Finder sites={sites} />
    </Suspense>
  );
}
