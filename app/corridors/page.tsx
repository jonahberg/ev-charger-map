import type { Metadata } from "next";
import Link from "next/link";
import { CorridorMap } from "@/components/corridors/corridor-map";
import { CorridorMethod } from "@/components/corridors/method";
import { Page, Section } from "@/components/page";
import { getCorridorOverview, type GapView } from "@/lib/corridors/queries";
import { formatDate, formatNumber, plural } from "@/lib/format";

export const metadata: Metadata = {
  title: "Freight corridors",
  description:
    "The federal zero-emission freight corridors, phase by phase, with the charging sites federal records mark for trucks on top, and the gaps along every major freight interstate.",
};

function gapPlaces(gap: GapView): string {
  return `${gap.start.label} to ${gap.end.label}`;
}

export default async function CorridorsPage() {
  const overview = await getCorridorOverview();
  const [first] = overview.phases;
  const firstHubs = first.hubAreas.filter((area) => area.reached).length;
  const routesWithNone = overview.routes.filter((route) => route.heavyOpen === 0).length;
  const last = overview.phases[overview.phases.length - 1];
  const span = `${first.years.split("–")[0]} to ${last.years.split("–").pop()}`;

  return (
    <Page>
      <header className="pt-10 pb-10 sm:pt-14">
        <p className="note text-ink-3">National Zero-Emission Freight Corridor Strategy</p>
        <h1 className="mt-5 max-w-[20ch] text-display text-balance">
          {plural(first.heavyOpen, "open charging site")} on the Phase 1 freight corridors{" "}
          {first.heavyOpen === 1 ? "is" : "are"} marked for heavy-duty trucks.
        </h1>
        <p className="mt-8 max-w-[62ch] text-xl leading-snug">
          The Joint Office of Energy and Transportation&rsquo;s strategy names the roads and hub areas where
          truck charging should come first, in {formatNumber(overview.phases.length)} phases from {span}.{" "}
          {formatNumber(firstHubs)} of the {formatNumber(first.hubAreas.length)} hub areas it draws for the
          first phase {firstHubs === 1 ? "holds" : "hold"} an open heavy-duty site. Counts as of{" "}
          {formatDate(overview.date, "long")}, within {overview.thresholdMiles} miles of a corridor.
        </p>
      </header>

      <CorridorMap
        marks={overview.marks}
        ports={overview.ports}
        phases={overview.phases}
        asOf={overview.date}
        national={overview.national.heavyOpen}
        threshold={overview.thresholdMiles}
      />

      <Section
        title="Phase by phase"
        id="phases"
        lede={`Sites within ${overview.thresholdMiles} miles of each phase's corridors. The corridors are cumulative, so each phase includes the ones before it.`}
      >
        <div className="overflow-x-auto border-t border-line-strong">
          <table className="w-full min-w-[52rem] border-collapse text-left text-[0.9375rem]">
            <thead>
              <tr className="border-b border-line-strong text-ink-3">
                <th scope="col" className="note py-3 pr-4 font-normal">
                  Phase
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Corridor miles
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Table 1
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Heavy-duty, open
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Medium-duty or larger, open
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Heavy-duty, planned
                </th>
                <th scope="col" className="note py-3 text-right font-normal">
                  Hub areas with an open heavy-duty site
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.phases.map((phase) => (
                <tr key={phase.phase} className="border-b border-line">
                  <th scope="row" className="py-3 pr-4 font-normal">
                    <span className="font-medium">Phase {phase.phase}</span>
                    <span className="block text-sm text-ink-2">
                      {phase.years}, {phase.outcome.toLowerCase()}
                    </span>
                  </th>
                  <td className="num py-3 pr-4 text-right">{formatNumber(phase.miles)}</td>
                  <td className="num py-3 pr-4 text-right text-ink-2">
                    {formatNumber(phase.strategyMiles)} ({phase.strategyShare}%)
                  </td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(phase.heavyOpen)}</td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(phase.truckOpen)}</td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(phase.heavyPlanned)}</td>
                  <td className="num py-3 text-right">
                    {formatNumber(phase.hubAreas.filter((area) => area.reached).length)} of{" "}
                    {formatNumber(phase.hubAreas.length)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-[70ch] text-sm text-ink-2">
          Corridor miles are measured on the federal map file; Table 1 is the strategy&rsquo;s own round
          figure and its share of the freight network. Nationally, {formatNumber(overview.national.heavyOpen)}{" "}
          open sites are marked for heavy-duty trucks and {formatNumber(overview.national.truckOpen)} for
          medium-duty or larger.
        </p>
      </Section>

      <Section
        title="The interstates"
        id="interstates"
        lede={`Sites within ${overview.thresholdMiles} miles of each route's centerline, and the longest stretch with no open heavy-duty site. ${formatNumber(routesWithNone)} of these ${formatNumber(overview.routes.length)} routes have none at all.`}
      >
        <div className="overflow-x-auto border-t border-line-strong">
          <table className="w-full min-w-[56rem] border-collapse text-left text-[0.9375rem]">
            <thead>
              <tr className="border-b border-line-strong text-ink-3">
                <th scope="col" className="note py-3 pr-4 font-normal">
                  Route
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Miles
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Heavy-duty, open
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Medium-duty or larger, open
                </th>
                <th scope="col" className="note py-3 pr-4 text-right font-normal">
                  Longest gap, heavy-duty
                </th>
                <th scope="col" className="note py-3 font-normal">
                  Where
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.routes.map((route) => (
                <tr key={route.id} className="border-b border-line">
                  <th scope="row" className="py-3 pr-4 font-normal">
                    <Link
                      href={`/corridors/${route.id}`}
                      className="font-medium underline decoration-line-strong hover:decoration-ink"
                    >
                      {route.name}
                    </Link>
                    <span className="block text-sm text-ink-2">
                      {route.qualifier ? `${route.qualifier}. ` : ""}Near {route.from.name},{" "}
                      {route.from.state} to near {route.to.name}, {route.to.state}
                    </span>
                  </th>
                  <td className="num py-3 pr-4 text-right">{formatNumber(Math.round(route.miles))}</td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(route.heavyOpen)}</td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(route.truckOpen)}</td>
                  <td className="num py-3 pr-4 text-right">
                    {route.longestHeavy ? formatNumber(Math.round(route.longestHeavy.miles)) : ""}
                  </td>
                  <td className="py-3 text-sm text-ink-2">
                    {route.heavyOpen === 0
                      ? "The whole route"
                      : route.longestHeavy
                        ? gapPlaces(route.longestHeavy)
                        : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="What is measured" id="method">
        <CorridorMethod threshold={overview.thresholdMiles} notReportedShare={overview.notReportedShare} />
      </Section>
    </Page>
  );
}
