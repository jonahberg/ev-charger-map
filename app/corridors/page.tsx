import type { Metadata } from "next";
import Link from "next/link";
import { CorridorMap } from "@/components/corridors/corridor-map";
import { CorridorMethod } from "@/components/corridors/method";
import { Card, CardTitle, Page, PageHeader, Stat } from "@/components/page";
import { buttonClass } from "@/components/ui/button";
import { LampBar, LampTrack } from "@/components/ui/lamps";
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

const HEAD = "py-2.5 pr-4 align-bottom font-normal";

export default async function CorridorsPage() {
  const overview = await getCorridorOverview();
  const [first] = overview.phases;
  const firstHubs = first.hubAreas.filter((area) => area.reached).length;
  // Phases 1 and 2 share one federal hub file, so the areas belong to both.
  const hubPhases =
    first.sharedHubFile.length > 1 ? `Phases ${first.sharedHubFile.join(" and ")}` : `Phase ${first.phase}`;
  const routesWithNone = overview.routes.filter((route) => route.heavyOpen === 0).length;
  const last = overview.phases[overview.phases.length - 1];
  const span = `${first.years.split("–")[0]} to ${last.years.split("–").pop()}`;
  const threshold = overview.thresholdMiles;

  return (
    <Page>
      <PageHeader
        title="Freight corridors"
        lede={
          <>
            {plural(first.heavyOpen, "open charging site")} on the Phase 1 freight corridors{" "}
            {first.heavyOpen === 1 ? "is" : "are"} marked for heavy-duty trucks, counting sites within{" "}
            {threshold} miles of a corridor. The Joint Office of Energy and Transportation&rsquo;s National
            Zero-Emission Freight Corridor Strategy names the roads and hub areas where truck charging should
            come first, in {formatNumber(overview.phases.length)} phases from {span}.
          </>
        }
        actions={
          <Link href="/map?class=hd" className={buttonClass("solid")}>
            Open the map
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Heavy-duty sites, Phase 1 corridors"
          value={formatNumber(first.heavyOpen)}
          caption={`Of ${formatNumber(overview.national.heavyOpen)} open in the country`}
          tone={first.heavyOpen > 0 ? "hd" : undefined}
        />
        <Stat
          label="Hub areas with an open heavy-duty site"
          value={formatNumber(firstHubs)}
          unit={`of ${formatNumber(first.hubAreas.length)}`}
          caption={`Areas drawn for ${hubPhases}`}
        />
        <Stat
          label="Medium-duty or larger, Phase 1"
          value={formatNumber(first.truckOpen)}
          caption={`Of ${formatNumber(overview.national.truckOpen)} open in the country`}
          tone={first.truckOpen > 0 ? "md" : undefined}
        />
        <Stat
          label="Interstates with no heavy-duty site"
          value={formatNumber(routesWithNone)}
          unit={`of ${formatNumber(overview.routes.length)}`}
          caption={`Within ${threshold} miles of the centerline`}
        />
      </div>

      <CorridorMap
        marks={overview.marks}
        ports={overview.ports}
        phases={overview.phases}
        asOf={formatDate(overview.date, "long")}
        national={overview.national.heavyOpen}
        threshold={threshold}
      />

      <Card id="phases">
        <CardTitle
          className="p-5 pb-4"
          title="Phase by phase"
          description={`Sites within ${threshold} miles of each phase's corridors. The corridors are cumulative, so each phase includes the ones before it.`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] border-collapse text-left">
            <thead>
              <tr className="note border-y border-line-strong">
                <th scope="col" className={`${HEAD} pl-5`}>
                  Phase
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Corridor miles
                </th>
                <th scope="col" className={`${HEAD} text-right whitespace-nowrap`}>
                  Strategy&rsquo;s Table 1
                </th>
                <th scope="col" className={HEAD}>
                  Heavy-duty, open
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Medium-duty or larger, open
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Heavy-duty, planned
                </th>
                <th scope="col" className={`${HEAD} pr-5`}>
                  Hub areas with an open heavy-duty site
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.phases.map((phase) => {
                const reached = phase.hubAreas.filter((area) => area.reached).length;
                return (
                  <tr key={phase.phase} className="border-b border-line last:border-b-0">
                    <th scope="row" className="py-3 pr-4 pl-5 font-normal">
                      <span className="font-medium">Phase {phase.phase}</span>
                      <span className="block text-sm whitespace-nowrap text-ink-2">
                        {phase.years}, {phase.outcome.toLowerCase()}
                      </span>
                    </th>
                    <td className="num py-3 pr-4 text-right">{formatNumber(phase.miles)}</td>
                    <td className="num py-3 pr-4 text-right whitespace-nowrap text-ink-2">
                      {formatNumber(phase.strategyMiles)} ({phase.strategyShare}%)
                    </td>
                    <td className="py-3 pr-4">
                      <span className="flex items-center gap-3">
                        <span className="num w-6 text-right font-medium">
                          {formatNumber(phase.heavyOpen)}
                        </span>
                        <LampBar count={phase.heavyOpen} color="var(--hd)" glow />
                      </span>
                    </td>
                    <td className="num py-3 pr-4 text-right">{formatNumber(phase.truckOpen)}</td>
                    <td className="num py-3 pr-4 text-right">{formatNumber(phase.heavyPlanned)}</td>
                    <td className="py-3 pr-5">
                      <span className="flex items-center gap-3">
                        <span className="num w-14 shrink-0 whitespace-nowrap">
                          {formatNumber(reached)} of {formatNumber(phase.hubAreas.length)}
                        </span>
                        <LampTrack total={phase.hubAreas.length} lit={reached} color="var(--hd)" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note border-t border-line-strong px-5 py-3.5">
          One lamp is one site, or one hub area. Corridor miles are measured on the federal map file; Table 1
          is the strategy&rsquo;s own round figure and its share of the freight network. Nationally,{" "}
          {formatNumber(overview.national.heavyOpen)} open sites are marked for heavy-duty trucks and{" "}
          {formatNumber(overview.national.truckOpen)} for medium-duty or larger.
        </p>
      </Card>

      <Card id="interstates">
        <CardTitle
          className="p-5 pb-4"
          title="The interstates"
          description={`Sites within ${threshold} miles of each route's centerline, and the longest stretch with no open heavy-duty site. ${formatNumber(routesWithNone)} of these ${formatNumber(overview.routes.length)} routes have none at all.`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[58rem] border-collapse text-left">
            <thead>
              <tr className="note border-y border-line-strong">
                <th scope="col" className={`${HEAD} pl-5`}>
                  Route
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Miles
                </th>
                <th scope="col" className={HEAD}>
                  Heavy-duty, open
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Medium-duty or larger, open
                </th>
                <th scope="col" className={`${HEAD} text-right`}>
                  Longest gap, heavy-duty
                </th>
                <th scope="col" className={`${HEAD} pr-5`}>
                  Where
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.routes.map((route) => (
                <tr key={route.id} className="border-b border-line last:border-b-0 hover:bg-paper">
                  <th scope="row" className="py-3 pr-4 pl-5 font-normal">
                    <Link
                      href={`/corridors/${route.id}`}
                      className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                    >
                      {route.name}
                    </Link>
                    <span className="block text-sm text-ink-2">
                      {route.qualifier ? `${route.qualifier}. ` : ""}Near {route.from.name},{" "}
                      {route.from.state} to near {route.to.name}, {route.to.state}
                    </span>
                  </th>
                  <td className="num py-3 pr-4 text-right">{formatNumber(Math.round(route.miles))}</td>
                  <td className="py-3 pr-4">
                    <span className="flex items-center gap-3">
                      <span className="num w-6 text-right">{formatNumber(route.heavyOpen)}</span>
                      <LampBar count={route.heavyOpen} color="var(--hd)" glow />
                    </span>
                  </td>
                  <td className="num py-3 pr-4 text-right">{formatNumber(route.truckOpen)}</td>
                  <td className="num py-3 pr-4 text-right">
                    {route.longestHeavy ? `${formatNumber(Math.round(route.longestHeavy.miles))} mi` : ""}
                  </td>
                  <td className="py-3 pr-5 text-sm text-ink-2">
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
        <p className="note border-t border-line-strong px-5 py-3.5">One lamp is one site.</p>
      </Card>

      <CorridorMethod threshold={threshold} notReportedShare={overview.notReportedShare} />
    </Page>
  );
}
