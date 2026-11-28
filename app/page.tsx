import Link from "next/link";
import { TruckPicture, type PictureSite } from "@/components/truck-picture";
import { networkName, STATE_NAMES } from "@/lib/data/labels";
import { getSummary, getTruckSites } from "@/lib/data/queries";
import { hasMegawatt } from "@/lib/data/stats";
import { formatDate, formatMonth, formatNumber, formatPower } from "@/lib/format";
import { projectUsa } from "@/lib/geo/usa";
import { SITE } from "@/lib/site";

export default async function OverviewPage() {
  const [summary, truckSites] = await Promise.all([getSummary(), getTruckSites()]);

  const pictureSites: PictureSite[] = truckSites
    .filter((site) => site.status !== "T")
    .flatMap((site) => {
      const point = projectUsa(site.lng, site.lat);
      if (!point) return [];
      return [
        {
          id: site.id,
          x: point[0],
          y: point[1],
          name: site.name,
          place: `${site.city}, ${site.state}`,
          vehicleClass: site.vehicleClass as "HD" | "MD",
          planned: site.status === "P",
          megawatt: hasMegawatt(site),
          maxKw: site.maxKw,
          ports: site.ports,
        },
      ];
    })
    // Planned under open, medium under heavy, so the marks that matter most sit on top.
    .sort((a, b) => Number(b.planned) - Number(a.planned));

  const heavySites = truckSites
    .filter((site) => site.vehicleClass === "HD")
    .sort((a, b) => Number(a.status !== "E") - Number(b.status !== "E") || b.ports - a.ports);

  const topState = summary.heavyDutyByState[0];

  return (
    <>
      <section className="mx-auto grid w-full max-w-[84rem] gap-x-10 gap-y-8 px-5 pt-8 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
        <div className="lg:pt-6">
          <h1 className="text-display font-extrabold text-balance lg:text-[2.75rem] xl:text-[3.25rem]">
            The United States has {formatNumber(summary.open.total)} public fast-charging sites. Federal
            records say a heavy-duty truck can pull into {formatNumber(summary.open.HD)} of them.
          </h1>
          <p className="mt-5 max-w-[48ch] text-[1.0625rem] text-ink-2">
            {SITE.name} counts where medium- and heavy-duty trucks can fast-charge, using the{" "}
            {SITE.source.agency}
            &rsquo;s station records. Counts as of {formatDate(summary.date, "long")}.
          </p>
        </div>
        <TruckPicture
          sites={pictureSites}
          counts={{
            all: summary.open.total,
            mediumOrLarger: summary.open.MD + summary.open.HD,
            heavy: summary.open.HD,
            heavyPlanned: summary.planned.HD,
          }}
        />
      </section>

      <section className="mx-auto mt-20 w-full max-w-[84rem] px-5 sm:px-8">
        <h2 className="text-2xl font-bold tracking-tight">Every heavy-duty site on record</h2>
        <p className="mt-2 max-w-[70ch] text-ink-2">
          {formatNumber(summary.open.HD)} are open with {formatNumber(summary.heavyDutyPorts)} fast-charging
          ports between them, and {formatNumber(summary.planned.HD)} more are planned.
          {topState
            ? ` ${STATE_NAMES[topState.state] ?? topState.state} has ${formatNumber(topState.count)} of the open sites.`
            : ""}{" "}
          {formatNumber(summary.megawattOpen)} offer megawatt charging.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left text-[0.9375rem]">
            <thead>
              <tr className="border-b border-line-strong text-sm text-ink-2">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Site
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Network
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Top power
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Fast ports
                </th>
                <th scope="col" className="py-2 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {heavySites.map((site) => (
                <tr key={site.id} className="border-b border-line">
                  <th scope="row" className="py-2.5 pr-4 font-normal">
                    <Link href={`/map?site=${site.id}`} className="font-semibold hover:underline">
                      {site.name}
                    </Link>
                    <span className="block text-sm text-ink-2">
                      {site.city}, {site.state}
                    </span>
                  </th>
                  <td className="py-2.5 pr-4 text-ink-2">{networkName(site.network)}</td>
                  <td className="num py-2.5 pr-4 text-right">{formatPower(site.maxKw)}</td>
                  <td className="num py-2.5 pr-4 text-right">{formatNumber(site.ports)}</td>
                  <td className="py-2.5 text-ink-2">
                    {site.status === "E"
                      ? site.opened
                        ? `Open since ${formatMonth(site.opened)}`
                        : "Open"
                      : site.status === "P"
                        ? "Planned"
                        : "Temporarily unavailable"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
