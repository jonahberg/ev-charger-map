import type { Metadata } from "next";
import Link from "next/link";
import { Figure } from "@/components/charts/figure";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { Lamp, LampBar } from "@/components/ui/lamps";
import { places } from "@/lib/data/overview";
import { isState } from "@/lib/data/states";
import { formatDate, formatNumber } from "@/lib/format";
import { getStateRows } from "./data";
import { StateTiles, tileKind } from "./state-tiles";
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
  const kinds = { hd: 0, md: 0, none: 0 };
  for (const row of rows) kinds[tileKind(row)] += 1;
  const heavy = rows
    .filter((row) => row.hd > 0 || row.plannedHd > 0)
    .sort((a, b) => b.hd - a.hd || b.plannedHd - a.plannedHd || a.name.localeCompare(b.name));

  return (
    <Page>
      <PageHeader
        title="Truck charging by state"
        lede={`Of the ${all}, ${formatNumber(withTruck)} have at least one open fast-charging site that federal records mark for medium- or heavy-duty trucks. ${formatNumber(withHd)} states have one marked for heavy-duty.`}
        actions={
          <Link href="/map" className={buttonClass("solid")}>
            Open the map
          </Link>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Figure
          title="Where a truck site is on record"
          description="Each state, DC and Puerto Rico is one lamp, placed roughly where it sits on the map."
          legend={
            <ul className="note flex flex-wrap gap-x-5 gap-y-1.5">
              <li className="flex items-center gap-2">
                <Lamp kind="hd" /> Heavy-duty site, {formatNumber(kinds.hd)}
              </li>
              <li className="flex items-center gap-2">
                <Lamp kind="md" /> Medium-duty only, {formatNumber(kinds.md)}
              </li>
              <li className="flex items-center gap-2">
                <Lamp kind="off" /> Neither, {formatNumber(kinds.none)}
              </li>
            </ul>
          }
          note="One lamp is one state. Open sites only."
          bodyClassName="flex items-center justify-center"
        >
          <StateTiles rows={rows} />
        </Figure>

        <Card className="flex flex-col p-5">
          <CardTitle
            title="Heavy-duty sites by state"
            description="Open sites federal records mark for heavy-duty trucks, with planned ones hollow."
          />
          <ul className="mt-5 flex flex-col gap-2.5">
            {heavy.map((row) => (
              <li
                key={row.code}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_auto]"
              >
                <Link href={`/states/${row.slug}`} className="hover:underline">
                  {row.name}
                </Link>
                <span className="col-span-2 row-start-2 flex items-center sm:col-span-1 sm:row-start-auto">
                  <LampBar count={row.hd} color="var(--hd)" glow />
                  <LampBar count={row.plannedHd} color="var(--hd)" hollow />
                </span>
                <span className="num text-right">
                  <span className="font-medium">{formatNumber(row.hd)}</span>
                  {row.plannedHd ? (
                    <span className="text-ink-2"> + {formatNumber(row.plannedHd)} planned</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="note mt-auto pt-5">
            One lamp is one site. {formatNumber(rows.length - heavy.length)} places have none open or planned.
          </p>
        </Card>
      </div>

      <Card id="table">
        <CardTitle
          className="p-5 pb-4"
          title="Every state, ranked"
          description={`Open public sites as of ${formatDate(date, "long")}. Press a column head to sort.`}
        />
        <StatesTable rows={rows} />
        <p className="note border-t border-line-strong px-5 py-3.5">
          Medium-duty and heavy-duty count open sites the record marks for that class; fast ports counts the
          ports at those sites. Planned sites are counted on their own. Private sites, such as fleet depots,
          are left out.
        </p>
      </Card>
    </Page>
  );
}
