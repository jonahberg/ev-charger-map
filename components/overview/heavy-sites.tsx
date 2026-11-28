import type { Overview } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { Block, Heading, Lead, TableFrame } from "./layout";
import { SiteTable } from "./site-table";

/** Section 7: the reference table of every heavy-duty site on record. */
export function HeavySites({ overview }: { overview: Overview }) {
  const sites = overview.heavy;
  const open = sites.filter((site) => site.status === "E");
  const planned = sites.filter((site) => site.status === "P").length;
  const unavailable = sites.filter((site) => site.status === "T").length;
  const ports = open.reduce((sum, site) => sum + site.ports, 0);

  return (
    <Block id="heavy-duty-sites">
      <Heading>Every heavy-duty site on record</Heading>
      <Lead className="text-ink-2">
        {formatNumber(open.length)} open with {plural(ports, "fast port")} between them,{" "}
        {formatNumber(planned)} planned
        {unavailable ? ` and ${formatNumber(unavailable)} temporarily unavailable` : ""}. Each row gives the
        record&rsquo;s power and ports, so you can judge each tag for yourself.
      </Lead>
      <TableFrame className="mt-10" title={`Heavy-duty sites, open first, then planned`}>
        <SiteTable sites={sites} caption="Every public site federal records mark for heavy-duty trucks" />
      </TableFrame>
    </Block>
  );
}
