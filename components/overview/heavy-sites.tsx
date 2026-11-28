import { Card, CardTitle } from "@/components/page";
import type { Overview } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { SiteTable } from "./site-table";

/** The reference table of every heavy-duty site on record. */
export function HeavySites({ overview }: { overview: Overview }) {
  const sites = overview.heavy;
  const open = sites.filter((site) => site.status === "E");
  const planned = sites.filter((site) => site.status === "P").length;
  const unavailable = sites.filter((site) => site.status === "T").length;
  const ports = open.reduce((sum, site) => sum + site.ports, 0);

  return (
    <Card id="heavy-duty-sites">
      <CardTitle
        className="p-5 pb-4"
        title="Every heavy-duty site on record"
        description={
          <>
            {formatNumber(open.length)} open with {plural(ports, "fast port")} between them,{" "}
            {formatNumber(planned)} planned
            {unavailable ? ` and ${formatNumber(unavailable)} temporarily unavailable` : ""}. Each row gives the
            record&rsquo;s power and ports, so you can judge each tag for yourself.
          </>
        }
      />
      <SiteTable sites={sites} caption="Every public site federal records mark for heavy-duty trucks" />
    </Card>
  );
}
