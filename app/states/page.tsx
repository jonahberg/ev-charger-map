import type { Metadata } from "next";
import { Lead } from "@/components/overview/layout";
import { Page } from "@/components/page";
import { places } from "@/lib/data/overview";
import { isState } from "@/lib/data/states";
import { formatDate, formatNumber } from "@/lib/format";
import { getStateRows } from "./data";
import { StatesTable } from "./states-table";

export const metadata: Metadata = {
  title: "Truck charging by state",
  description:
    "Every state, DC and Puerto Rico ranked by the public fast-charging sites federal records mark for medium- and heavy-duty trucks.",
};

const SHORT: Record<string, string> = { DC: "DC" };

export default async function StatesPage() {
  const { date, rows } = await getStateRows();
  const states = rows.filter((row) => isState(row.code));
  const others = rows.filter((row) => !isState(row.code)).map((row) => SHORT[row.code] ?? row.name);
  const all = places(states.length, others).text;
  const withHd = states.filter((row) => row.hd > 0).length;
  const withTruck = rows.filter((row) => row.hd + row.md > 0).length;

  return (
    <Page>
      <header className="pt-10 sm:pt-14">
        <h1 className="max-w-[18ch] text-5xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-7xl">
          Truck charging by state
        </h1>
        <Lead className="mt-6 max-w-[58ch]">
          Of the {all}, {formatNumber(withTruck)} have at least one open fast-charging site that federal
          records mark for medium- or heavy-duty trucks. {formatNumber(withHd)} states have one marked for
          heavy-duty. Counts are open public sites as of {formatDate(date, "long")}.
        </Lead>
      </header>

      <div className="mt-10 border border-line-strong sm:mt-14">
        <p className="note flex justify-between gap-4 px-4 pt-3.5 text-ink-3 sm:px-6">
          <span>Table 1 / Sites by state, sortable</span>
          <span className="num">As of {date}</span>
        </p>
        <div className="px-4 pt-2 pb-2 sm:px-6">
          <StatesTable rows={rows} />
        </div>
      </div>
      <p className="mt-3 max-w-[70ch] text-sm text-ink-3">
        Medium-duty and heavy-duty count open sites the record marks for that class; fast ports counts the
        ports at those sites. Planned sites are counted on their own. Private sites, such as fleet depots, are
        left out.
      </p>
    </Page>
  );
}
