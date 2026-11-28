import Link from "next/link";
import { Plate, type PlateCallout, type PlateSite } from "@/components/hero/plate";
import { getSummary, getTruckSites } from "@/lib/data/queries";
import { hasMegawatt } from "@/lib/data/stats";
import { formatDate, formatNumber, formatPower, plural } from "@/lib/format";
import { projectUsa } from "@/lib/geo/usa";
import { SITE } from "@/lib/site";

/** The front page's opening: the headline finding, what it means, and Figure 1. */
export async function Hero() {
  const [summary, truckSites] = await Promise.all([getSummary(), getTruckSites()]);

  const plateSites: (PlateSite & { open: boolean })[] = truckSites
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
          open: site.status === "E",
        },
      ];
    })
    // Planned under open, so the marks that matter most sit on top.
    .sort((a, b) => Number(b.planned) - Number(a.planned));

  // The three largest open heavy-duty sites get a numbered callout on the figure.
  const largest = plateSites
    .filter((site) => site.vehicleClass === "HD" && site.open)
    .sort((a, b) => b.ports - a.ports)
    .slice(0, 3);
  const callouts: PlateCallout[] = largest.map((site, index) => ({ n: index + 1, x: site.x, y: site.y }));

  const open = summary.open;
  const notReportedShare = Math.round((open.none / open.total) * 100);

  return (
    <section className="mx-auto w-full max-w-[90rem] px-5 pt-10 sm:px-10 sm:pt-14">
      <h1 className="max-w-[19ch] text-display text-balance">
        The United States has {formatNumber(open.total)} public fast-charging sites. Federal records say a
        heavy-duty truck can pull into {formatNumber(open.HD)}.
      </h1>

      <div className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col border border-line-strong bg-panel p-6 sm:p-10">
          <h2 className="text-4xl leading-[1.05] font-medium tracking-[-0.04em] text-balance sm:text-5xl">
            A fast charger is not a truck charger.
          </h2>
          <p className="mt-6 text-xl leading-snug">
            Every public fast-charging site in the {SITE.source.agency}&rsquo;s records is on this map. For{" "}
            {notReportedShare}% of them, the record does not say what size of vehicle can reach it.
          </p>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-2">
            Where it does, {formatNumber(open.LD)} are marked for cars and pickups only.{" "}
            {formatNumber(open.MD + open.HD)} can take a medium-duty truck, and {formatNumber(open.HD)} a
            heavy-duty one. {SITE.name} reads the records every day and keeps the count.
          </p>

          <div className="mt-10">
            <h3 className="note text-ink-3">Largest open heavy-duty sites</h3>
            <ol className="mt-3 border-t border-line-strong">
              {largest.map((site, index) => (
                <li key={site.id} className="border-b border-line-strong">
                  <Link
                    href={`/map?site=${site.id}`}
                    className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 py-3 transition-colors hover:bg-paper"
                  >
                    <span className="note grid size-[1.125rem] place-items-center self-center bg-ink font-medium text-paper">
                      {index + 1}
                    </span>
                    <span>
                      <span className="font-medium group-hover:underline">{site.name}</span>
                      <span className="block text-sm text-ink-2">{site.place}</span>
                    </span>
                    <span className="num text-right text-sm text-ink-2">
                      {formatPower(site.maxKw)}
                      <span className="block">{plural(site.ports, "port")}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>

          <p className="mt-auto pt-8 text-sm text-ink-2">
            Counts as of {formatDate(summary.date, "long")}.{" "}
            <Link href="/methodology" className="text-ink underline decoration-ink-3 hover:decoration-ink">
              How this is counted
            </Link>
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Link
              href="/map"
              className="flex h-16 items-center bg-sign px-6 text-xl font-medium tracking-tight text-on-sign transition-colors hover:bg-sign-hover sm:h-20 sm:px-8 sm:text-2xl"
            >
              Open the map
            </Link>
            <Link
              href="/data"
              className="flex h-16 items-center border border-line-strong px-6 text-xl font-medium tracking-tight transition-colors hover:bg-panel sm:h-20 sm:px-8 sm:text-2xl"
            >
              Get the data
            </Link>
          </div>
          <Plate
            sites={plateSites}
            counts={{
              all: open.total,
              mediumOrLarger: open.MD + open.HD,
              heavy: open.HD,
              heavyPlanned: summary.planned.HD,
            }}
            callouts={callouts}
            asOf={summary.date}
          />
        </div>
      </div>
    </section>
  );
}
