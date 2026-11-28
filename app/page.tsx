import Link from "next/link";
import { Hero } from "@/components/hero/hero";
import { networkName, STATE_NAMES } from "@/lib/data/labels";
import { getSummary, getTruckSites } from "@/lib/data/queries";
import { formatMonth, formatNumber, formatPower } from "@/lib/format";

export default async function OverviewPage() {
  const [summary, truckSites] = await Promise.all([getSummary(), getTruckSites()]);

  const heavySites = truckSites
    .filter((site) => site.vehicleClass === "HD")
    .sort((a, b) => Number(a.status !== "E") - Number(b.status !== "E") || b.ports - a.ports);

  const topState = summary.heavyDutyByState[0];

  return (
    <>
      <Hero />

      <section className="mx-auto mt-24 w-full max-w-[90rem] px-5 sm:px-10">
        <h2 className="text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
          Every heavy-duty site on record
        </h2>
        <p className="mt-4 max-w-[62ch] text-xl leading-snug text-ink-2">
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
              <tr className="note border-b border-line-strong text-ink-3">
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
                <tr key={site.id} className="border-b border-line transition-colors hover:bg-panel">
                  <th scope="row" className="py-2.5 pr-4 font-normal">
                    <Link href={`/map?site=${site.id}`} className="font-medium hover:underline">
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
