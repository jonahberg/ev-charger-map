import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Swatch } from "@/components/charts/figure";
import { Body, Heading, Lead, Panel, TableFrame } from "@/components/overview/layout";
import { SiteName, SiteTable } from "@/components/overview/site-table";
import { Page } from "@/components/page";
import { cx } from "@/lib/cx";
import {
  aboutMiles,
  codeFromSlug,
  rankText,
  shortName,
  STATE_CODES,
  stateLede,
  stateName,
  stateSlug,
  type Rank,
} from "@/lib/data/states";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { getStateDetail } from "../data";
import { StateMap } from "./state-map";

export function generateStaticParams() {
  return STATE_CODES.map((code) => ({ code: stateSlug(code) }));
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = codeFromSlug((await params).code);
  if (!code) return {};
  return {
    title: `Truck charging in ${stateName(code)}`,
    description: `Public fast-charging sites in ${stateName(code)} that federal records mark for medium- and heavy-duty trucks, with their power and ports.`,
  };
}

function Fact({
  label,
  value,
  rank,
  className,
}: {
  label: string;
  value: number;
  rank?: Rank | null;
  className?: string;
}) {
  return (
    <div className={cx("border-line-strong p-5 sm:p-6", className)}>
      <dt className="note text-ink-3">{label}</dt>
      <dd className="mt-3 text-4xl leading-none font-medium tracking-[-0.03em]">{formatNumber(value)}</dd>
      <dd className="mt-2 text-sm text-ink-2">
        {rank ? rankText(rank) : value === 0 ? "None on record" : ""}
      </dd>
    </div>
  );
}

/**
 * The page reads its URL inside Suspense, so the route's shared shell stays
 * free of one state's data. Every state is prerendered whole at build time;
 * the fallback only shows for a code the build did not know.
 */
export default function StatePage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<StateFallback />}>
      <StateContent params={params} />
    </Suspense>
  );
}

function StateFallback() {
  return (
    <Page>
      <header className="pt-10 sm:pt-14">
        <nav aria-label="Breadcrumb" className="note text-ink-3">
          <Link href="/states" className="hover:text-ink">
            States
          </Link>
        </nav>
        <div className="mt-5 h-[7.5rem] max-w-[56ch]" aria-busy="true" />
      </header>
    </Page>
  );
}

async function StateContent({ params }: { params: Promise<{ code: string }> }) {
  const code = codeFromSlug((await params).code);
  if (!code) notFound();
  const detail = await getStateDetail(code);
  if (!detail) notFound();
  const { row, ranks, sites, nearest, nearestHeavy } = detail;
  const planned = row.plannedHd + row.plannedMd;
  const badges = new Map(detail.marks.filter((mark) => mark.badge).map((mark) => [mark.id, mark.badge!]));
  const badged = sites
    .filter((site) => badges.has(site.id))
    .sort((a, b) => badges.get(a.id)! - badges.get(b.id)!);
  const nearestFar = nearest.length > 0 && nearest[0].miles > 500;

  return (
    <Page>
      <header className="pt-10 sm:pt-14">
        <nav aria-label="Breadcrumb" className="note text-ink-3">
          <Link href="/states" className="hover:text-ink">
            States
          </Link>{" "}
          / {row.name}
        </nav>
        <h1 className="mt-5 max-w-[16ch] text-5xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-7xl">
          {row.name}
        </h1>
        <p className="mt-6 max-w-[56ch] text-xl leading-snug">{stateLede(row)}</p>
      </header>

      <dl className="mt-10 grid grid-cols-2 border-t border-l border-line-strong sm:mt-14 lg:grid-cols-5 [&>div]:border-r [&>div]:border-b">
        <Fact label="Open fast-charging sites" value={row.open} rank={ranks.open} />
        <Fact label="Medium-duty, open" value={row.md} rank={ranks.md} />
        <Fact label="Heavy-duty, open" value={row.hd} rank={ranks.hd} />
        <Fact label="Planned for trucks" value={planned} />
        <Fact
          label="Fast ports, truck sites"
          value={row.truckPorts}
          rank={ranks.truckPorts}
          className="max-lg:col-span-2"
        />
      </dl>
      <p className="mt-3 text-sm text-ink-3">
        Ranks are among the 50 states, DC and Puerto Rico. Counts are open public sites unless marked planned.
      </p>

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <StateMap detail={detail} />

        <Panel>
          {row.md + row.hd > 0 ? (
            <>
              <h2 className="text-[1.75rem] leading-[1.1] font-medium tracking-[-0.035em] sm:text-[2rem]">
                Largest open sites
              </h2>
              <ol className="mt-6 border-t border-line-strong">
                {badged.map((site) => (
                  <li
                    key={site.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-b border-line-strong py-3"
                  >
                    <SiteName site={site} badge={badges.get(site.id)} />
                    <span className="num text-right text-sm text-ink-2">
                      {formatPower(site.maxKw)}
                      <span className="block">{plural(site.ports, "port")}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {nearestHeavy ? (
                <Body className="mt-6">
                  No open site here is marked for heavy-duty trucks. The nearest one on record is{" "}
                  <Link
                    href={`/sites/${nearestHeavy.site.id}`}
                    className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink"
                  >
                    {nearestHeavy.site.name}
                  </Link>{" "}
                  in {nearestHeavy.site.city}, {nearestHeavy.site.state}, {aboutMiles(nearestHeavy.miles)}{" "}
                  from the {shortName(row.code)} line.
                </Body>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="text-[1.75rem] leading-[1.1] font-medium tracking-[-0.035em] text-balance sm:text-[2rem]">
                No open site here is marked for trucks
              </h2>
              <Lead className="text-lg">
                {row.open > 0
                  ? `None of ${shortName(row.code)}'s ${plural(row.open, "open fast-charging site")} has a federal record that says a medium- or heavy-duty truck can reach it.`
                  : `${shortName(row.code)} has no open fast-charging site on record.`}
              </Lead>
              {nearest.length > 0 ? (
                nearestFar ? (
                  <Body>
                    The nearest site marked for trucks is{" "}
                    <Link
                      href={`/sites/${nearest[0].site.id}`}
                      className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink"
                    >
                      {nearest[0].site.name}
                    </Link>{" "}
                    in {nearest[0].site.city}, {nearest[0].site.state}, {aboutMiles(nearest[0].miles)} away.
                  </Body>
                ) : (
                  <>
                    <p className="note mt-8 text-ink-3">Nearest sites marked for trucks</p>
                    <ol className="mt-3 border-t border-line-strong">
                      {nearest.map(({ site, miles }) => (
                        <li
                          key={site.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-b border-line-strong py-3"
                        >
                          <span className="flex items-start gap-3">
                            <Swatch kind={site.vehicleClass === "HD" ? "hd" : "md"} className="mt-1.5" />
                            <SiteName site={site} />
                          </span>
                          <span className="num text-right text-sm text-ink-2">
                            {aboutMiles(miles).replace("about ", "")}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 text-sm text-ink-3">
                      Straight-line distance to the nearest point of the {shortName(row.code)} border or
                      coast.
                    </p>
                  </>
                )
              ) : null}
            </>
          )}
        </Panel>
      </div>

      {sites.length > 0 ? (
        <section className="mt-24">
          <Heading>{`Every site marked for trucks in ${row.name}`}</Heading>
          <Lead className="text-ink-2">
            {plural(sites.length, "site")}, open first. Power and ports are as each record gives them, so you
            can judge each tag for yourself.
          </Lead>
          <TableFrame className="mt-10" title={`Sites marked for trucks, ${row.name}`}>
            <SiteTable
              sites={sites}
              caption={`Public sites in ${row.name} marked for trucks`}
              showClass
              badges={badges}
            />
          </TableFrame>
        </section>
      ) : null}

      <nav aria-label="Other states" className="mt-24 flex flex-wrap gap-4">
        <Link
          href="/states"
          className="flex h-16 items-center border border-line-strong px-6 text-xl font-medium tracking-tight transition-colors hover:bg-panel"
        >
          Every state, ranked
        </Link>
        <Link
          href="/map"
          className="flex h-16 items-center bg-sign px-6 text-xl font-medium tracking-tight text-on-sign transition-colors hover:bg-sign-hover"
        >
          Open the map
        </Link>
      </nav>
    </Page>
  );
}
