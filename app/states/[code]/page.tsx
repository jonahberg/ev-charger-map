import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteName, SiteTable } from "@/components/overview/site-table";
import { Card, CardTitle, Page, PageHeader, Stat } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { Lamp, LampGrid } from "@/components/ui/lamps";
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

function caption(value: number, rank: Rank | null | undefined): string | undefined {
  if (rank) return rankText(rank);
  return value === 0 ? "None on record" : undefined;
}

const TEXT_LINK = "text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink";

const trail = (
  <Link href="/states" className="hover:text-ink">
    States
  </Link>
);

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
      <header>
        <div className="note mb-3">{trail}</div>
        <div className="h-[7.5rem] max-w-[56ch]" aria-busy="true" />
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
  const hasTrucks = row.md + row.hd > 0;
  const count = (status: string, vehicleClass?: string) =>
    sites.filter((site) => site.status === status && (!vehicleClass || site.vehicleClass === vehicleClass))
      .length;
  const sitesBy = {
    hd: count("E", "HD"),
    md: count("E", "MD"),
    hdPlanned: count("P", "HD"),
    mdPlanned: count("P", "MD"),
    planned: count("P"),
    unavailable: count("T"),
  };

  return (
    <Page>
      <PageHeader
        trail={trail}
        title={row.name}
        lede={stateLede(row)}
        actions={
          <>
            <Link href="/states" className={buttonClass("outline")}>
              Every state
            </Link>
            <Link href="/map" className={buttonClass("solid")}>
              Open the map
            </Link>
          </>
        }
      />

      <div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Stat
            compact
            label="Heavy-duty sites open"
            value={formatNumber(row.hd)}
            caption={caption(row.hd, ranks.hd)}
            tone={row.hd > 0 ? "hd" : undefined}
          />
          <Stat
            compact
            label="Medium-duty sites open"
            value={formatNumber(row.md)}
            caption={caption(row.md, ranks.md)}
            tone={row.md > 0 ? "md" : undefined}
          />
          <Stat
            compact
            label="Fast ports at truck sites"
            value={formatNumber(row.truckPorts)}
            caption={caption(row.truckPorts, ranks.truckPorts)}
          />
          <Stat
            compact
            label="Planned for trucks"
            value={formatNumber(planned)}
            caption={planned === 0 ? "None on record" : "Permitted or under construction"}
          />
          <Stat
            compact
            label="All fast-charging sites"
            value={formatNumber(row.open)}
            caption={caption(row.open, ranks.open)}
            className="sm:max-xl:col-span-2"
          />
        </div>
        <p className="note mt-3">
          Ranks are among the 50 states, DC and Puerto Rico. Counts are open public sites unless marked
          planned.
        </p>
      </div>

      <div className={cx("grid gap-4", detail.map && "xl:grid-cols-[minmax(0,1fr)_22rem]")}>
        <StateMap detail={detail} />

        <Card className="flex flex-col p-5">
          {hasTrucks ? (
            <>
              <CardTitle
                title="Largest open sites"
                description={
                  detail.map
                    ? "Ranked by fast ports. The numbers match the marks on the map."
                    : "Ranked by fast ports."
                }
              />
              <ol className="mt-4 border-t border-line">
                {badged.map((site) => (
                  <li
                    key={site.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-b border-line py-3"
                  >
                    <SiteName site={site} badge={detail.map ? badges.get(site.id) : undefined} />
                    <span className="num text-right text-sm text-ink-2">
                      {formatPower(site.maxKw)}
                      <span className="block">{plural(site.ports, "port")}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-auto pt-6">
                <h3 className="font-semibold">
                  {sites.length === 1 ? "The one site" : `All ${formatNumber(sites.length)} sites`} marked for
                  trucks
                </h3>
                <div
                  className="mt-3"
                  role="img"
                  aria-label={`${plural(sitesBy.hd, "open heavy-duty site")}, ${plural(sitesBy.md, "open medium-duty site")} and ${plural(sitesBy.planned, "planned site")}, one lamp each.`}
                >
                  <LampGrid
                    segments={[
                      { count: sitesBy.hd, color: "var(--hd)", glow: true },
                      { count: sitesBy.hdPlanned, color: "var(--hd)", hollow: true },
                      { count: sitesBy.md, color: "var(--md)" },
                      { count: sitesBy.mdPlanned, color: "var(--md)", hollow: true },
                    ]}
                  />
                </div>
                <p className="note mt-3">
                  One lamp is one site; hollow lamps are planned.
                  {sitesBy.unavailable > 0
                    ? ` ${plural(sitesBy.unavailable, "temporarily unavailable site is", "temporarily unavailable sites are")} not drawn.`
                    : ""}
                </p>
              </div>
              {nearestHeavy ? (
                <p className="pt-6 text-ink-2">
                  No open site here is marked for heavy-duty trucks. The nearest one on record is{" "}
                  <Link href={`/sites/${nearestHeavy.site.id}`} className={TEXT_LINK}>
                    {nearestHeavy.site.name}
                  </Link>{" "}
                  in {nearestHeavy.site.city}, {nearestHeavy.site.state}, {aboutMiles(nearestHeavy.miles)}{" "}
                  from the {shortName(row.code)} line.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <CardTitle
                title="No open site here is marked for trucks"
                description={
                  row.open > 0
                    ? `None of ${shortName(row.code)}'s ${plural(row.open, "open fast-charging site")} has a federal record that says a medium- or heavy-duty truck can reach it.`
                    : `${shortName(row.code)} has no open fast-charging site on record.`
                }
              />
              {nearest.length > 0 ? (
                nearestFar ? (
                  <p className="mt-4 text-ink-2">
                    The nearest site marked for trucks is{" "}
                    <Link href={`/sites/${nearest[0].site.id}`} className={TEXT_LINK}>
                      {nearest[0].site.name}
                    </Link>{" "}
                    in {nearest[0].site.city}, {nearest[0].site.state}, {aboutMiles(nearest[0].miles)} away.
                  </p>
                ) : (
                  <>
                    <h3 className="mt-6 font-semibold">Nearest sites marked for trucks</h3>
                    <ol className="mt-3 border-t border-line">
                      {nearest.map(({ site, miles }) => (
                        <li
                          key={site.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-b border-line py-3"
                        >
                          <span className="flex items-start gap-3">
                            <Lamp kind={site.vehicleClass === "HD" ? "hd" : "md"} className="mt-1.5" />
                            <SiteName site={site} />
                          </span>
                          <span className="num text-right text-sm text-ink-2">
                            {aboutMiles(miles).replace("about ", "")}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="note mt-auto pt-4">
                      Straight-line distance to the nearest point of the {shortName(row.code)} border or
                      coast.
                    </p>
                  </>
                )
              ) : null}
            </>
          )}
        </Card>
      </div>

      {sites.length > 0 ? (
        <Card id="sites">
          <CardTitle
            className="p-5 pb-4"
            title={`Every site marked for trucks in ${row.name}`}
            description={`${plural(sites.length, "site")}, open first. Power and ports are as each record gives them, so you can judge each tag for yourself.`}
          />
          <SiteTable
            sites={sites}
            caption={`Public sites in ${row.name} marked for trucks`}
            showClass
            badges={detail.map ? badges : undefined}
          />
        </Card>
      ) : null}
    </Page>
  );
}
