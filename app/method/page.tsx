import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Method" };

/** Placeholder: how a hub gets on the list and how it is checked. */
export default function MethodPage() {
  return (
    <Page>
      <PageHeader title="Method" lede="How a hub gets on the list and how it is checked." />
    </Page>
  );
}
