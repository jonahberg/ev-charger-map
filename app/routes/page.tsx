import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/page";
import { LampBar } from "@/components/ui/lamps";
import { formatNumber } from "@/lib/format";
import { wholeRoute } from "@/lib/hubs/routes";
import { getRoutesPage, type RouteRow } from "./_lib/queries";

export const metadata: Metadata = {
  title: "Check a route",
  description: "Truck charging hubs along each interstate in order, and the longest stretch without one.",
  alternates: { canonical: "/routes" },
};

const HEAD = "py-3 pr-4 align-bottom font-normal";
const CELL = "py-2.5 pr-4 align-top";
const LINK = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

function place(ref: RouteRow["from"]) {
  return `${ref.name}, ${ref.state}`;
}

export default async function RoutesPage() {
  const { sentence, rows } = await getRoutesPage();
  return (
    <Page>
      <PageHeader title="Check a route" lede={sentence} />
      <section aria-label="Interstates" className="min-w-0 border border-line-strong bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left md:min-w-[46rem]">
            <thead>
              <tr className="note border-b border-line-strong">
                <th scope="col" className={`${HEAD} pl-5`}>
                  Route
                </th>
                <th scope="col" className={`${HEAD} hidden md:table-cell`}>
                  Ends
                </th>
                <th scope="col" className={`${HEAD} hidden text-right md:table-cell`}>
                  Miles
                </th>
                <th scope="col" className={HEAD}>
                  Open hubs
                </th>
                <th scope="col" className={`${HEAD} pr-5 text-right`}>
                  {/* Two lines at most, at any width. */}
                  <span className="block whitespace-nowrap">Longest gap</span>
                  <span className="block whitespace-nowrap">for any truck</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-b-0">
                  <th scope="row" className={`${CELL} pl-5 font-medium md:whitespace-nowrap`}>
                    <Link href={`/routes/${row.id}`} className={LINK}>
                      {row.name}
                    </Link>
                    {row.qualifier ? <span className="note block font-normal">{row.qualifier}</span> : null}
                    {/* On a phone the ends and length fold in under the route. */}
                    <span className="note block font-normal md:hidden">
                      {place(row.from)} to {place(row.to)}, {formatNumber(Math.round(row.miles))} mi
                    </span>
                  </th>
                  <td className={`${CELL} hidden text-ink-2 md:table-cell`}>
                    {place(row.from)} to {place(row.to)}
                  </td>
                  <td className={`${CELL} num hidden text-right md:table-cell`}>
                    {formatNumber(Math.round(row.miles))}
                  </td>
                  <td className={CELL}>
                    {row.open.total ? (
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <LampBar count={row.open.total} color="var(--hd)" className="max-sm:hidden" />
                        <span className="num">{formatNumber(row.open.total)}</span>
                        {row.open.reported ? (
                          <span className="note text-ink-3">{formatNumber(row.open.reported)} reported</span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="num text-ink-3">0</span>
                    )}
                  </td>
                  <td className={`${CELL} pr-5 text-right whitespace-nowrap`}>
                    {wholeRoute(row.longestAnyTruck, row.miles) ? (
                      <span className="text-ink-3">Whole route</span>
                    ) : (
                      <span className="num">{formatNumber(Math.round(row.longestAnyTruck ?? 0))} mi</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Page>
  );
}
