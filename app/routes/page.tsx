import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/page";
import { Term } from "@/components/shell/term";
import { Lamp } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { wholeRoute } from "@/lib/hubs/routes";
import { getRoutesPage, type RouteRow } from "./_lib/queries";

export const metadata: Metadata = {
  title: "Interstate truck charging routes",
  description:
    "Compare truck charging hubs by interstate. Choose a route to see which hubs you can use and how far apart they are.",
  alternates: { canonical: "/routes" },
};

/** One line per interstate, scaled end to end. A hub open to any truck stays on top in a cluster. */
function RouteLine({ row }: { row: RouteRow }) {
  return (
    <span aria-hidden className="relative mx-1 my-2 block h-px bg-line-strong">
      <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 border-x border-ink-3" />
      {row.dots.map((dot, index) => (
        <span
          key={index}
          className={cx(
            "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full",
            dot.anyTruck ? "z-10 size-2.5 bg-hd" : "size-2 bg-ink-3",
          )}
          style={{ left: `${(dot.mile / row.miles) * 100}%` }}
        />
      ))}
    </span>
  );
}

const HEAD = "py-3 pr-4 align-bottom font-normal";

export default async function RoutesPage() {
  const { sentence, rows } = await getRoutesPage();
  return (
    <Page>
      <PageHeader title="Check a route" lede={sentence} />
      <section
        aria-label="Interstates"
        className="@container min-w-0 rounded-lg border border-line-strong bg-panel"
      >
        <div className="note flex flex-wrap gap-x-5 gap-y-2 border-b border-line-strong px-5 py-3">
          <span className="flex items-center gap-2">
            <Lamp kind="hd" />
            Open to any truck
          </span>
          <span className="flex items-center gap-2">
            <Lamp kind="gray" className="size-2" />
            Other open hubs
          </span>
          <span className="sm:ml-auto">
            Totals include hubs <Term id="reported">reported</Term> open.
          </span>
        </div>
        <table className="w-full border-collapse text-left @max-2xl:block print:break-inside-auto! print:[print-color-adjust:exact]">
          <thead className="@max-2xl:sr-only">
            <tr className="note border-b border-line-strong">
              <th scope="col" className={`${HEAD} pl-5`}>
                Route
              </th>
              <th scope="col" className={HEAD}>
                Start and end
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Miles
              </th>
              <th scope="col" className={HEAD}>
                Open hubs
              </th>
              <th scope="col" className={`${HEAD} pr-5 text-right`}>
                Longest gap
                <br />
                for any truck
              </th>
            </tr>
          </thead>
          <tbody className="@max-2xl:block">
            {rows.map((row) => (
              <tr
                key={row.id}
                className="group relative border-b border-line last:border-b-0 hover:bg-paper focus-within:bg-paper @max-2xl:grid @max-2xl:grid-cols-[1fr_auto] @max-2xl:gap-x-3 @max-2xl:gap-y-1 @max-2xl:px-4 @max-2xl:py-4"
              >
                <th scope="row" className="text-left font-semibold @2xl:py-4 @2xl:pr-4 @2xl:pl-5">
                  <Link
                    href={`/routes/${row.id}`}
                    aria-label={row.qualifier ? `${row.name} (${row.qualifier})` : row.name}
                    className="text-lg whitespace-nowrap underline decoration-line-strong underline-offset-4 after:absolute after:inset-0 after:z-20 group-hover:decoration-ink"
                  >
                    {row.name}
                  </Link>
                  {row.qualifier ? <span className="note block font-normal">{row.qualifier}</span> : null}
                </th>
                <td className="text-sm text-ink-2 @max-2xl:col-span-2 @max-2xl:row-start-2 @2xl:w-2/5 @2xl:py-3.5 @2xl:pr-6">
                  <span className="flex justify-between gap-3">
                    <span>
                      {row.from.name}, {row.from.state}
                    </span>
                    <span className="sr-only">to</span>
                    <span className="text-right">
                      {row.to.name}, {row.to.state}
                    </span>
                  </span>
                  <RouteLine row={row} />
                </td>
                <td className="num text-right @max-2xl:col-start-2 @max-2xl:row-start-1 @max-2xl:self-center @max-2xl:text-ink-2 @2xl:pr-4">
                  {formatNumber(Math.round(row.miles))}
                  <span className="@2xl:hidden"> mi</span>
                </td>
                <td className="num @2xl:py-3 @2xl:pr-4">
                  {formatNumber(row.open.total)}
                  <span className="@2xl:hidden"> open</span>
                  {row.open.total > 0 ? (
                    <span className="note block">
                      {formatNumber(row.open.total - row.open.reported)} confirmed
                      {row.open.reported ? `, ${formatNumber(row.open.reported)} reported` : ""}
                    </span>
                  ) : null}
                </td>
                <td className="text-right @2xl:py-3 @2xl:pr-5">
                  {wholeRoute(row.longestAnyTruck, row.miles) ? (
                    <span className="text-ink-2">Entire route</span>
                  ) : (
                    <span className="num">
                      {row.approximate ? "About " : ""}
                      {formatNumber(Math.round(row.longestAnyTruck ?? 0))} mi
                    </span>
                  )}
                  <span className="note block @2xl:hidden">
                    Longest gap
                    <br />
                    for any truck
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
