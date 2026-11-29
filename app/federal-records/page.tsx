import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Federal record check" };

/** Placeholder: what federal records list, mark wrongly or miss, hub by hub. */
export default function FederalRecordsPage() {
  return (
    <Page>
      <PageHeader
        title="Federal record check"
        lede="How each hub on the list appears in federal station records."
      />
    </Page>
  );
}
