import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CorridorMethod } from "@/components/corridors/method";
import { RouteStrip, type StripGap } from "@/components/corridors/route-strip";
import { Page, Section } from "@/components/page";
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

export default function RoutePage({ params }: Params) {
  return (
    <Suspense fallback={<Page className="min-h-[80vh]">{null}</Page>}>
      <RouteContent params={params} />
    </Suspense>
  );
}

function gapEnds(gap: GapView) {
  return `${gap.start.label} to ${gap.end.label}`;
}

function GapEndCell({ end, mile }: { end: GapView["start"]; mile: number }) {
  return (
    <td className="py-2.5 pr-4">
      {end.site ? (
        <Link
          href={`/sites/${end.site.id}`}
          className="underline decoration-line-strong hover:decoration-ink"
        >
          {end.label}
        </Link>
      ) : (
        <span className="text-ink-2">{end.label}</span>
      )}
      <span className="num block text-sm text-ink-3">Mile {formatNumber(Math.round(mile))}</span>
    </td>
  );
}

/** Every gap along the route, in order, with the longest set in medium weight. */
function GapTable({ gaps, longest }: { gaps: GapView[]; longest: GapView | null }) {
  return (
    <div className="overflow-x-auto border-t border-line-strong">
      <table className="w-full min-w-[40rem] border-collapse text-left text-[0.9375rem]">
        <thead>
          <tr className="border-b border-line-strong text-ink-3">
            <th scope="col" className="note py-3 pr-4 text-right font-normal">
              Miles
            </th>
            <th scope="col" className="note py-3 pr-4 font-normal">
              From
            </th>
            <th scope="col" className="note py-3 pr-4 font-normal">
              To
            </th>
            <th scope="col" className="note py-3 font-normal">
              States
            </th>
          </tr>
        </thead>
        <tbody>
          {gaps.map((gap) => (
            <tr key={gap.from} className="border-b border-line">
              <td className={`num py-2.5 pr-4 text-right ${gap.from === longest?.from ? "font-medium" : ""}`}>
                {formatNumber(Math.round(gap.miles))}
              </td>
              <GapEndCell end={gap.start} mile={gap.from} />
              <GapEndCell end={gap.end} mile={gap.to} />
              <td className="py-2.5 text-ink-2">{gap.states.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

  const facts: [string, string][] = [
    ["Length", `${formatNumber(Math.round(route.miles))} mi`],
    ["Heavy-duty, open", formatNumber(heavyOpen.length)],
    ["Medium-duty or larger, open", formatNumber(truckOpen.length)],
    ["Longest gap, heavy-duty", longestHeavy ? `${formatNumber(Math.round(longestHeavy.miles))} mi` : "None"],
    [
      "Longest gap, medium-duty or larger",
      longestTruck ? `${formatNumber(Math.round(longestTruck.miles))} mi` : "None",
    ],
  ];

  return (
    <Page>
      <header className="pt-10 pb-10 sm:pt-14">
        <p className="note text-ink-3">
          <Link href="/corridors" className="hover:text-ink">
            Freight corridors
          </Link>{" "}
          / {route.name}
        </p>
        <h1 className="mt-5 max-w-[22ch] text-display text-balance">{title}</h1>
        <p className="mt-8 max-w-[64ch] text-xl leading-snug">
          {heavyOpen.length === 0
            ? `No open site that federal records mark for heavy-duty trucks lies within ${threshold} miles of its ${formatNumber(Math.round(route.miles))} miles, ${ends}.`
            : `${plural(heavyOpen.length, "open site")} that federal records mark for heavy-duty trucks ${heavyOpen.length === 1 ? "lies" : "lie"} within ${threshold} miles of its ${formatNumber(Math.round(route.miles))} miles, ${ends}. The longest stretch without one runs ${formatNumber(Math.round(longestHeavy!.miles))} miles, from ${gapEnds(longestHeavy!)}.`}{" "}
          {longestTruck && truckOpen.length
            ? `Counting medium-duty sites too, the longest stretch is ${formatNumber(Math.round(longestTruck.miles))} miles, from ${gapEnds(longestTruck)}.`
            : ""}
        </p>
        <dl className="mt-10 grid grid-cols-2 border-t border-l border-line-strong sm:grid-cols-3 lg:grid-cols-5">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex flex-col justify-between border-r border-b border-line-strong px-4 py-3.5"
            >
              <dt className="note text-ink-3">{label}</dt>
              <dd className="num mt-2 text-2xl font-medium tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <RouteStrip
        name={route.name}
        from={fromLabel}
        to={toLabel}
        asOf={detail.date}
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

      <Section
        title="Sites in route order"
        id="sites"
        lede={`${plural(sites.length, "site")} within ${threshold} miles of the centerline that federal records mark for trucks: ${formatNumber(truckOpen.length)} open, ${formatNumber(planned.length)} planned. Mile 0 is the ${route.direction === "west-east" ? "west" : "south"} end.`}
      >
        {sites.length ? (
          <div className="overflow-x-auto border-t border-line-strong">
            <table className="w-full min-w-[50rem] border-collapse text-left text-[0.9375rem]">
              <thead>
                <tr className="border-b border-line-strong text-ink-3">
                  <th scope="col" className="note py-3 pr-4 text-right font-normal">
                    Mile
                  </th>
                  <th scope="col" className="note py-3 pr-4 font-normal">
                    Site
                  </th>
                  <th scope="col" className="note py-3 pr-4 font-normal">
                    Marked for
                  </th>
                  <th scope="col" className="note py-3 pr-4 font-normal">
                    Status
                  </th>
                  <th scope="col" className="note py-3 pr-4 text-right font-normal">
                    Top power
                  </th>
                  <th scope="col" className="note py-3 pr-4 text-right font-normal">
                    Fast ports
                  </th>
                  <th scope="col" className="note py-3 text-right font-normal">
                    Off route, mi
                  </th>
                </tr>
              </thead>
              <tbody>
                {sites.map((site) => (
                  <tr key={site.id} className="border-b border-line">
                    <td className="num py-2.5 pr-4 text-right">{formatNumber(Math.round(site.mile))}</td>
                    <th scope="row" className="py-2.5 pr-4 font-normal">
                      <Link
                        href={`/sites/${site.id}`}
                        className="font-medium underline decoration-line-strong hover:decoration-ink"
                      >
                        {site.name}
                      </Link>
                      <span className="block text-sm text-ink-2">
                        {site.city}, {site.state}, {networkName(site.network)}
                      </span>
                    </th>
                    <td className="py-2.5 pr-4">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className={
                            site.vehicleClass === "HD"
                              ? site.status === "P"
                                ? "size-2.5 border-[1.5px] border-hd"
                                : "size-2.5 bg-hd"
                              : site.status === "P"
                                ? "size-[5px] border border-md"
                                : "size-[5px] bg-md"
                          }
                        />
                        {site.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-ink-2">{STATUS_LABEL[site.status]}</td>
                    <td className="num py-2.5 pr-4 text-right">{formatPower(site.maxKw)}</td>
                    <td className="num py-2.5 pr-4 text-right">{formatNumber(site.ports)}</td>
                    <td className="num py-2.5 text-right">{site.offMiles.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="max-w-[70ch] text-ink-2">
            Federal records mark no truck charging site within {threshold} miles of this route.
          </p>
        )}
      </Section>

      <Section
        title="Gaps between open heavy-duty sites"
        id="gaps"
        lede="Measured along the centerline, from each end of the route and between consecutive open sites marked for heavy-duty trucks."
      >
        <GapTable gaps={heavyGaps} longest={longestHeavy} />
      </Section>

      <Section
        title="Gaps between open sites, medium-duty or larger"
        id="gaps-medium"
        lede="The same measure counting every open site marked for medium-duty or heavy-duty trucks."
      >
        <GapTable gaps={truckGaps} longest={longestTruck} />
      </Section>

      <Section title="How this route is drawn" id="drawing">
        <div className="max-w-[68ch] text-[1.0625rem] leading-relaxed">
          <p>
            The centerline runs {formatNumber(Math.round(route.miles))} miles.{" "}
            {formatNumber(Math.round(route.ownMiles))} of them are segments the National Highway Freight
            Network files under {route.name} itself (their LENGTH field sums to{" "}
            {formatNumber(Math.round(route.lengthFieldMiles))} miles, including{" "}
            {formatNumber(Math.round(route.offChainMiles))} miles of ramps or second carriageways left off the
            line).
            {published
              ? ` FHWA's Interstate route log gives ${formatNumber(Math.round(published.miles))} miles under this number and lists ${formatNumber(Math.round(published.sharedMiles))} miles shared with other routes.`
              : ""}
          </p>
          {viaStretches.length ? (
            <p className="mt-4 text-ink-2">
              Where the network files shared road under another number, the centerline follows that road:{" "}
              {viaStretches
                .map(
                  (stretch) =>
                    `${formatNumber(Math.round(stretch.to - stretch.from))} mi on ${stretch.via} from mile ${formatNumber(Math.round(stretch.from))}`,
                )
                .join("; ")}
              .
            </p>
          ) : null}
          {straightStretches.length ? (
            <p className="mt-4 text-ink-2">
              {plural(straightStretches.length, "stretch", "stretches")} with no mapped road{" "}
              {straightStretches.length === 1 ? "is" : "are"} joined straight, and no site is placed on{" "}
              {straightStretches.length === 1 ? "it" : "them"}:{" "}
              {straightStretches
                .map(
                  (stretch) =>
                    `${(stretch.to - stretch.from).toFixed(1)} mi at mile ${formatNumber(Math.round(stretch.from))}`,
                )
                .join("; ")}
              .
            </p>
          ) : null}
          <p className="mt-4 text-ink-2">
            Ends are labelled with the nearest Census place. Counts as of {formatDate(detail.date, "long")}.
          </p>
        </div>
      </Section>

      <Section title="What is measured" id="method">
        <CorridorMethod threshold={threshold} notReportedShare={detail.notReportedShare} />
      </Section>
    </Page>
  );
}
