import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CorridorMethod } from "@/components/corridors/method";
import { RouteStrip, type StripGap } from "@/components/corridors/route-strip";
import { Card, CardTitle, Page, PageHeader, Stat } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { Lamp } from "@/components/ui/lamps";
import { endLabel } from "@/lib/corridors/coverage";
import { findRoute, ROUTE_IDS } from "@/lib/corridors/data";
import { ON_ROUTE_MILES } from "@/lib/corridors/place";
import { getRouteDetail, type GapView } from "@/lib/corridors/queries";
import { networkName, STATUS_LABEL } from "@/lib/data/labels";
import { formatDate, formatNumber, formatPower, plural } from "@/lib/format";

type Params = { params: Promise<{ route: string }> };

export function generateStaticParams() {
  return ROUTE_IDS.map((route) => ({ route }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const route = findRoute((await params).route);
  if (!route) return { title: "Route not found" };
  return {
    title: `${route.name}${route.qualifier ? ` (${route.qualifier})` : ""} truck charging`,
    description: `Every charging site federal records mark for trucks within ${ON_ROUTE_MILES} miles of ${route.name}, from ${endLabel(route, "start")} to ${endLabel(route, "end")}, and the gaps between them.`,
  };
}

const trail = (
  <Link href="/corridors" className="hover:text-ink">
    Freight corridors
  </Link>
);

export default function RoutePage({ params }: Params) {
  return (
    <Suspense
      fallback={
        <Page className="min-h-[80vh]">
          <div className="note">{trail}</div>
        </Page>
      }
    >
      <RouteContent params={params} />
    </Suspense>
  );
}

function gapEnds(gap: GapView) {
  return `${gap.start.label} to ${gap.end.label}`;
}

const HEAD = "py-2.5 pr-4 align-bottom font-normal";
const LINK = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

function GapEndCell({ end, mile }: { end: GapView["start"]; mile: number }) {
  return (
    <td className="py-2.5 pr-4">
      {end.site ? (
        <Link href={`/sites/${end.site.id}`} className={LINK}>
          {end.label}
        </Link>
      ) : (
        <span className="text-ink-2">{end.label}</span>
      )}
      <span className="num block text-sm text-ink-2">Mile {formatNumber(Math.round(mile))}</span>
    </td>
  );
}

/** Every gap along the route, in order, in a card, with the longest set in medium weight. */
function GapTable({
  id,
  title,
  description,
  gaps,
  longest,
}: {
  id: string;
  title: string;
  description: string;
  gaps: GapView[];
  longest: GapView | null;
}) {
  return (
    <Card id={id}>
      <CardTitle className="p-5 pb-4" title={title} description={description} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left">
          <thead>
            <tr className="note border-y border-line-strong">
              <th scope="col" className={`${HEAD} pl-5 text-right`}>
                Miles
              </th>
              <th scope="col" className={HEAD}>
                From
              </th>
              <th scope="col" className={HEAD}>
                To
              </th>
              <th scope="col" className={`${HEAD} pr-5`}>
                States
              </th>
            </tr>
          </thead>
          <tbody>
            {gaps.map((gap) => {
              const isLongest = gap.from === longest?.from;
              return (
                <tr key={gap.from} className="border-b border-line align-top last:border-b-0">
                  <td className={`num py-2.5 pr-4 pl-5 text-right ${isLongest ? "font-semibold" : ""}`}>
                    {formatNumber(Math.round(gap.miles))}
                    {isLongest ? <span className="note block font-normal">Longest</span> : null}
                  </td>
                  <GapEndCell end={gap.start} mile={gap.from} />
                  <GapEndCell end={gap.end} mile={gap.to} />
                  <td className="py-2.5 pr-5 text-ink-2">{gap.states.join(", ")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function stripGaps(gaps: GapView[], longest: GapView | null): StripGap[] {
  return gaps.map((gap) => ({
    from: gap.from,
    to: gap.to,
    miles: gap.miles,
    longest: gap.from === longest?.from,
  }));
}

async function RouteContent({ params }: Params) {
  const detail = await getRouteDetail((await params).route);
  if (!detail) notFound();
  const {
    route,
    sites,
    heavyGaps,
    truckGaps,
    longestHeavy,
    longestTruck,
    thresholdMiles: threshold,
  } = detail;
  const title = `${route.name}${route.qualifier ? `, ${route.qualifier}` : ""}`;
  // Route ends are labelled by the nearest Census place, so always "near".
  const ends = `from ${endLabel(route, "start")} to ${endLabel(route, "end")}`;
  const fromLabel = `near ${route.from.name}, ${route.from.state}`;
  const toLabel = `near ${route.to.name}, ${route.to.state}`;
  const heavyOpen = sites.filter((site) => site.vehicleClass === "HD" && site.status === "E");
  const truckOpen = sites.filter((site) => site.status === "E");
  const planned = sites.filter((site) => site.status === "P");
  const viaStretches = route.stretches.filter((stretch) => stretch.kind === "via");
  const straightStretches = route.stretches.filter((stretch) => stretch.kind === "straight");
  const published = route.published;
  const miles = (value: number) => formatNumber(Math.round(value));

  return (
    <Page>
      <PageHeader
        trail={trail}
        title={title}
        lede={
          <>
            {heavyOpen.length === 0
              ? `No open site that federal records mark for heavy-duty trucks lies within ${threshold} miles of its ${miles(route.miles)} miles, ${ends}.`
              : `${plural(heavyOpen.length, "open site")} that federal records mark for heavy-duty trucks ${heavyOpen.length === 1 ? "lies" : "lie"} within ${threshold} miles of its ${miles(route.miles)} miles, ${ends}. The longest stretch without one runs ${miles(longestHeavy!.miles)} miles, from ${gapEnds(longestHeavy!)}.`}{" "}
            {longestTruck && truckOpen.length
              ? `Counting medium-duty sites too, the longest stretch is ${miles(longestTruck.miles)} miles, from ${gapEnds(longestTruck)}.`
              : ""}
          </>
        }
        actions={
          <Link href="/corridors" className={buttonClass("outline")}>
            Every corridor
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          compact
          label="Heavy-duty sites open"
          value={formatNumber(heavyOpen.length)}
          caption={`Within ${threshold} miles of the route`}
          tone={heavyOpen.length > 0 ? "hd" : undefined}
        />
        <Stat
          compact
          label="Longest gap, heavy-duty"
          value={longestHeavy ? miles(longestHeavy.miles) : "None"}
          unit={longestHeavy ? "mi" : undefined}
          caption="With no open heavy-duty site"
        />
        <Stat
          compact
          label="Medium-duty or larger, open"
          value={formatNumber(truckOpen.length)}
          caption={`Within ${threshold} miles of the route`}
          tone={truckOpen.length > 0 ? "md" : undefined}
        />
        <Stat
          compact
          label="Longest gap, medium-duty or larger"
          value={longestTruck ? miles(longestTruck.miles) : "None"}
          unit={longestTruck ? "mi" : undefined}
          caption="With no open site marked for trucks"
        />
        <Stat
          compact
          label="Length"
          value={miles(route.miles)}
          unit="mi"
          caption="Along the mapped centerline"
          className="sm:max-xl:col-span-2"
        />
      </div>

      <RouteStrip
        name={route.name}
        from={fromLabel}
        to={toLabel}
        asOf={formatDate(detail.date, "long")}
        miles={route.miles}
        threshold={threshold}
        states={route.states}
        cities={route.cities}
        stretches={route.stretches}
        sites={sites.map((site) => ({
          id: site.id,
          name: site.name,
          place: `${site.city}, ${site.state}`,
          network: networkName(site.network),
          mile: site.mile,
          offMiles: site.offMiles,
          vehicleClass: site.vehicleClass,
          open: site.status === "E",
          planned: site.status === "P",
          megawatt: site.megawatt,
          maxKw: site.maxKw,
          ports: site.ports,
        }))}
        gaps={{ heavy: stripGaps(heavyGaps, longestHeavy), truck: stripGaps(truckGaps, longestTruck) }}
      />

      <Card id="sites">
        <CardTitle
          className="p-5 pb-4"
          title="Sites in route order"
          description={`${plural(sites.length, "site")} within ${threshold} miles of the centerline that federal records mark for trucks: ${formatNumber(truckOpen.length)} open, ${formatNumber(planned.length)} planned. Mile 0 is the ${route.direction === "west-east" ? "west" : "south"} end.`}
        />
        {sites.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] border-collapse text-left">
              <thead>
                <tr className="note border-y border-line-strong">
                  <th scope="col" className={`${HEAD} pl-5 text-right`}>
                    Mile
                  </th>
                  <th scope="col" className={HEAD}>
                    Site
                  </th>
                  <th scope="col" className={HEAD}>
                    Marked for
                  </th>
                  <th scope="col" className={HEAD}>
                    Status
                  </th>
                  <th scope="col" className={`${HEAD} text-right`}>
                    Top power
                  </th>
                  <th scope="col" className={`${HEAD} text-right`}>
                    Fast ports
                  </th>
                  <th scope="col" className={`${HEAD} pr-5 text-right`}>
                    Off route, mi
                  </th>
                </tr>
              </thead>
              <tbody>
                {sites.map((site) => {
                  const heavy = site.vehicleClass === "HD";
                  const isPlanned = site.status === "P";
                  return (
                    <tr
                      key={site.id}
                      className="border-b border-line align-top last:border-b-0 hover:bg-paper"
                    >
                      <td className="num py-2.5 pr-4 pl-5 text-right">{miles(site.mile)}</td>
                      <th scope="row" className="py-2.5 pr-4 font-normal">
                        <Link href={`/sites/${site.id}`} className={`font-medium ${LINK}`}>
                          {site.name}
                        </Link>
                        <span className="block text-sm text-ink-2">
                          {site.city}, {site.state}, {networkName(site.network)}
                        </span>
                      </th>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <span className="flex items-center gap-2">
                          <Lamp
                            kind={heavy ? (isPlanned ? "hd-planned" : "hd") : isPlanned ? "md-planned" : "md"}
                          />
                          {heavy ? "Heavy-duty" : "Medium-duty"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-ink-2">{STATUS_LABEL[site.status]}</td>
                      <td className="num py-2.5 pr-4 text-right whitespace-nowrap">
                        {formatPower(site.maxKw)}
                      </td>
                      <td className="num py-2.5 pr-4 text-right">{formatNumber(site.ports)}</td>
                      <td className="num py-2.5 pr-5 text-right">{site.offMiles.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="max-w-[60ch] px-5 pb-5 text-ink-2">
            Federal records mark no truck charging site within {threshold} miles of this route.
          </p>
        )}
      </Card>

      <GapTable
        id="gaps"
        title="Gaps between open heavy-duty sites"
        description="Measured along the centerline, from each end of the route and between consecutive open sites marked for heavy-duty trucks."
        gaps={heavyGaps}
        longest={longestHeavy}
      />
      <GapTable
        id="gaps-medium"
        title="Gaps between open sites, medium-duty or larger"
        description="The same measure counting every open site marked for medium-duty or heavy-duty trucks."
        gaps={truckGaps}
        longest={longestTruck}
      />

      <Card id="drawing" className="p-5">
        <CardTitle title="How this route is drawn" />
        <div className="mt-4 gap-10 leading-relaxed text-ink-2 md:columns-2 [&>p]:mb-3 [&>p]:max-w-[35rem] [&>p]:break-inside-avoid">
          <p className="text-ink">
            The centerline runs {miles(route.miles)} miles. {miles(route.ownMiles)} of them are segments the
            National Highway Freight Network files under {route.name} itself (their LENGTH field sums to{" "}
            {miles(route.lengthFieldMiles)} miles, including {miles(route.offChainMiles)} miles of ramps or
            second carriageways left off the line).
            {published
              ? ` FHWA's Interstate route log gives ${miles(published.miles)} miles under this number and lists ${miles(published.sharedMiles)} miles shared with other routes.`
              : ""}
          </p>
          {viaStretches.length ? (
            <p>
              Where the network files shared road under another number, the centerline follows that road:{" "}
              {viaStretches
                .map(
                  (stretch) =>
                    `${miles(stretch.to - stretch.from)} mi on ${stretch.via} from mile ${miles(stretch.from)}`,
                )
                .join("; ")}
              .
            </p>
          ) : null}
          {straightStretches.length ? (
            <p>
              {plural(straightStretches.length, "stretch", "stretches")} with no mapped road{" "}
              {straightStretches.length === 1 ? "is" : "are"} joined straight, and no site is placed on{" "}
              {straightStretches.length === 1 ? "it" : "them"}:{" "}
              {straightStretches
                .map(
                  (stretch) => `${(stretch.to - stretch.from).toFixed(1)} mi at mile ${miles(stretch.from)}`,
                )
                .join("; ")}
              .
            </p>
          ) : null}
          <p>
            Ends are labelled with the nearest Census place. Counts as of {formatDate(detail.date, "long")}.
          </p>
        </div>
      </Card>
      <CorridorMethod threshold={threshold} notReportedShare={detail.notReportedShare} />
    </Page>
  );
}
