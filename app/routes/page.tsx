import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Routes" };

/** Placeholder: the interstates, each with its hubs in order. */
export default function RoutesPage() {
  return (
    <Page>
      <PageHeader
        title="Routes"
        lede="Pick an interstate to see its hubs in order and the gaps between them."
      />
    </Page>
  );
}
