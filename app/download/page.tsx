import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Download" };

/** Placeholder: the list as CSV, JSON and GeoJSON, and the API. */
export default function DownloadPage() {
  return (
    <Page>
      <PageHeader title="Download" lede="The hub list as a file, and the API." />
    </Page>
  );
}
