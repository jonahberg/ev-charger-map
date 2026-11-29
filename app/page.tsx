import Link from "next/link";
import { LampBar, LampStack, LampTrack } from "@/components/ui/lamps";
import { LampMap } from "@/components/home/lamp-map";
import { buttonClass } from "@/components/ui/button";
import { getHomeData } from "@/lib/data/home";
import { formatMonth, formatNumber, formatPower } from "@/lib/format";
import { cx } from "@/lib/cx";
import { STATE_NAMES } from "@/lib/data/labels";
import type { Station } from "@/lib/data/types";

/** Lamps in the "what the records say" bars; each stands for the same number of sites. */
const SHARE_LAMPS = 30;
/** Ports per lamp in the table. */
const PORTS_PER_LAMP = 10;
/** Lamps across in each column of the openings chart. */
const COLUMN_ACROSS = 5;

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("min-w-0 border border-line-strong bg-panel", className)}>{children}</section>
  );
}

function Stat({
  label,
  value,
  caption,
  tone,
  aside,
}: {
  label: string;
  value: string;
  caption: string;
  tone?: "hd" | "md";
  aside?: string;
}) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-medium text-ink-2">{label}</h2>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cx(
            "readout text-[3.5rem] sm:text-[4rem]",
            tone === "hd" && "text-hd [text-shadow:0_0_22px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
            tone === "md" && "text-md",
          )}
        >
          {value}
        </span>
        {aside ? <span className="num text-sm font-medium text-ok">{aside}</span> : null}
      </p>
      <p className="mt-2 text-ink-2">{caption}</p>
    </Card>
  );
}

function status(site: Station): { text: string; open: boolean } {
  if (site.status === "E")
    return { text: site.opened ? `Open since ${formatMonth(site.opened)}` : "Open", open: true };
  return { text: site.status === "P" ? "Planned" : "Temporarily unavailable", open: false };
}

export default async function OverviewPage() {
  const home = await getHomeData();
  const { open, planned } = home.summary;
  const mediumOrLarger = open.MD + open.HD;

  const shares = [
    { label: "Not reported", count: open.none, color: "var(--ink-3)" },
    { label: "Cars and pickups only", count: open.LD, color: "var(--ink)" },
    { label: "Medium-duty trucks", count: open.MD, color: "var(--md)" },
    { label: "Heavy-duty trucks", count: open.HD, color: "var(--hd)" },
  ];
  const sitesPerLamp = Math.round(open.total / SHARE_LAMPS);
  const notReportedShare = Math.round((open.none / open.total) * 100);

  const topStates = home.summary.heavyDutyByState.filter((entry) => entry.count > 1);
  const singleStates = home.summary.heavyDutyByState.length - topStates.length;
  // The 50 states, with the District of Columbia named separately.
  const heavyPlaces = home.summary.heavyDutyByState
    .map((entry) => entry.state)
    .filter((state) => state !== "PR");
  const districtHasOne = heavyPlaces.includes("DC");
  const statesWithout = 50 - (heavyPlaces.length - (districtHasOne ? 1 : 0));
  const withoutHeavy = districtHasOne
    ? `${statesWithout} states have none on record.`
    : `${statesWithout} states and D.C. have none on record.`;

  const tableSites = [...home.largestOpen, ...(home.largestPlanned ? [home.largestPlanned] : [])];

  return (
    <div className="flex w-full max-w-[86rem] flex-col gap-5 px-5 pt-7 pb-4 sm:px-8 sm:pt-9">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          <h1 className="text-display text-balance">Truck charging in the United States</h1>
          <p className="mt-3 max-w-[58ch] text-[1.0625rem] text-ink-2">
            Federal records list {formatNumber(open.total)} public fast-charging sites. They say a heavy-duty
            truck can pull into {formatNumber(open.HD)} of them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/data" className={buttonClass("outline")}>
            Download data
          </Link>
          <Link href="/map" className={buttonClass("solid")}>
            Open the map
          </Link>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Heavy-duty sites open"
          value={formatNumber(open.HD)}
          caption="Class 7 and 8 trucks"
          tone="hd"
          aside={home.heavyOpenedThisYear > 0 ? `+${home.heavyOpenedThisYear} in ${home.year}` : undefined}
        />
        <Stat
          label="Medium-duty or larger"
          value={formatNumber(mediumOrLarger)}
          caption={`Class 3 trucks and up, in ${home.statesWithTruckSite} states`}
          tone="md"
        />
        <Stat
          label="Heavy-duty sites planned"
          value={formatNumber(planned.HD)}
          caption="Permitted or under construction"
        />
        <Stat
          label="All fast-charging sites"
          value={formatNumber(open.total)}
          caption="Open to the public, any vehicle"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <LampMap counts={{ all: open.total, mediumOrLarger, heavy: open.HD, heavyPlanned: planned.HD }} />

        <Card className="flex flex-col p-5">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">What the records say</h2>
          <p className="mt-1 text-ink-2">
            The largest vehicle each open site can take, according to its federal record.
          </p>
          <ul className="mt-5 flex flex-col gap-4">
            {shares.map((share) => (
              <li key={share.label}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium">{share.label}</span>
                  <span className="num">
                    {formatNumber(share.count)}{" "}
                    <span className="inline-block w-[3.25rem] text-right text-ink-2">
                      {((share.count / open.total) * 100).toFixed(1)}%
                    </span>
                  </span>
                </div>
                <div className="mt-2">
                  <LampTrack
                    total={SHARE_LAMPS}
                    lit={Math.max(1, Math.round(share.count / sitesPerLamp))}
                    color={share.color}
                    glow={share.label.startsWith("Heavy")}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="note mt-4">
            One lamp is about {formatNumber(sitesPerLamp)} sites. The two truck rows round up to a single
            lamp.
          </p>
          <h3 className="mt-7 border-t border-line-strong pt-5 font-semibold">Heavy-duty sites by state</h3>
          <ul className="mt-3 flex flex-col gap-2.5">
            {topStates.map((entry) => (
              <li key={entry.state} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
                <Link href={`/states/${entry.state.toLowerCase()}`} className="hover:underline">
                  {STATE_NAMES[entry.state] ?? entry.state}
                </Link>
                <LampBar count={entry.count} color="var(--hd)" glow />
                <span className="num font-medium">{entry.count}</span>
              </li>
            ))}
          </ul>
          <p className="note mt-3">
            One lamp is one site. {singleStates > 0 ? `${singleStates} more states have one each. ` : ""}
            {withoutHeavy}
          </p>
          <div className="mt-auto pt-7">
            <p className="border-l-2 border-hd pl-4 text-[1.0625rem] leading-snug">
              {notReportedShare}% of open sites have no vehicle class on record, so the truck counts here are
              a floor, not a census.
            </p>
            <Link
              href="/methodology"
              className="mt-4 inline-block font-medium underline decoration-ink-3 hover:decoration-ink"
            >
              How this is counted
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
        <Card className="flex flex-col p-5">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Truck sites opened each year</h2>
          <p className="mt-1 text-ink-2">
            Open sites marked for medium- or heavy-duty trucks. {home.year} is the year so far.
          </p>
          <div
            role="img"
            aria-label={`Truck sites opened by year: ${home.openedByYear.map((entry) => `${entry.total} in ${entry.year}`).join(", ")}.`}
            className="mt-6 flex flex-1 items-end justify-between gap-2 border-b border-line-strong pb-1"
          >
            {home.openedByYear.map((entry) => (
              <div key={entry.year} className="flex flex-col items-center gap-2">
                <span className="num text-[0.9375rem] font-medium">{formatNumber(entry.total)}</span>
                <LampStack
                  across={COLUMN_ACROSS}
                  segments={[
                    { count: entry.heavy, color: "var(--hd)" },
                    { count: entry.total - entry.heavy, color: "var(--md)" },
                  ]}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between gap-2 pt-2">
            {home.openedByYear.map((entry) => (
              <div key={entry.year} className="num text-center" style={{ width: COLUMN_ACROSS * 10 }}>
                <span className="block text-sm">{entry.year}</span>
                <span className={cx("note block", entry.heavy > 0 && "text-hd")}>
                  {entry.heavy > 0 ? `${entry.heavy} heavy` : " "}
                </span>
              </div>
            ))}
          </div>
          <p className="note mt-4">One lamp is one site. Amber lamps are the heavy-duty sites among them.</p>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.01em]">Largest heavy-duty sites</h2>
              <p className="mt-1 text-ink-2">
                Ranked by fast-charging ports. One lamp is {PORTS_PER_LAMP} ports.
              </p>
            </div>
            <Link href="/map?class=hd" className={buttonClass("outline", "sm")}>
              See all {formatNumber(open.HD + planned.HD)}
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <thead>
                <tr className="note border-y border-line-strong">
                  <th scope="col" className="px-5 py-2.5 font-normal">
                    Site
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-normal">
                    Top power
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-normal">
                    Fast ports
                  </th>
                  <th scope="col" className="py-2.5 pr-5 pl-3 font-normal">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableSites.map((site) => {
                  const state = status(site);
                  return (
                    <tr key={site.id} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-5 py-3 font-normal">
                        <Link href={`/map?site=${site.id}`} className="font-medium hover:underline">
                          {site.name}
                        </Link>
                        <span className="block text-sm text-ink-2">
                          {site.city}, {site.state}
                        </span>
                      </th>
                      <td className="num px-3 py-3 text-right whitespace-nowrap">
                        {formatPower(site.maxKw)}
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-3">
                          <span className="num w-8 text-right font-medium">{formatNumber(site.ports)}</span>
                          <LampBar
                            count={Math.max(1, Math.round(site.ports / PORTS_PER_LAMP))}
                            color="var(--hd)"
                            hollow={!state.open}
                          />
                        </span>
                      </td>
                      <td
                        className={cx(
                          "py-3 pr-5 pl-3 whitespace-nowrap",
                          state.open ? "text-ok" : "text-ink-2",
                        )}
                      >
                        {state.text}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
