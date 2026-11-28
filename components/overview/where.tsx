import Link from "next/link";
import { Figure, Legend } from "@/components/charts/figure";
import { RankTable, type RankRow } from "@/components/charts/rank-table";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { buttonClass } from "@/components/ui/button";
import { places, statesHeading, type Overview, type StateBar } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { lampUnit, lampUnitNote } from "@/lib/lamp-scale";

/** Lamps the longest row may use, so the table still fits a phone after a short scroll at most. */
const ROOM = 20;

function rows(bars: StateBar[], kind: "hd" | "md"): RankRow[] {
  const word = kind === "hd" ? "heavy-duty" : "medium-duty";
  return bars.map((bar) => ({
    key: bar.code,
    label: (
      <Link href={`/states/${bar.slug}`} className="whitespace-nowrap underline-offset-4 hover:underline">
        {bar.name}
      </Link>
    ),
    value: bar.open,
    planned: bar.planned,
    cells: [formatNumber(bar.ports)],
    tip: tip({
      title: bar.name,
      lines: [
        { value: formatNumber(bar.open), label: `open ${word} sites`, kind },
        {
          value: formatNumber(bar.planned),
          label: "planned",
          kind: kind === "hd" ? "hd-planned" : "md-planned",
        },
        { value: formatNumber(bar.ports), label: "fast ports at the open sites" },
      ],
    }),
  }));
}

function unitOf(bars: StateBar[]): number {
  return lampUnit(Math.max(1, ...bars.map((bar) => bar.open + bar.planned)), ROOM);
}

/** Which states the truck sites are in, and how many have none. */
export function Where({ overview }: { overview: Overview }) {
  const { states, mix } = overview;
  const hdPlanned = states.hd.reduce((sum, bar) => sum + bar.planned, 0);
  const [first, second] = states.hd;
  const none = places(states.statesWithoutTruck, states.othersWithoutTruck);
  const leader = states.mdLeader;
  const perSite = (bar: StateBar) => (bar.open ? bar.ports / bar.open : 0);
  const hdUnit = unitOf(states.hd);
  const mdUnit = unitOf(states.md);
  const rounding = (unit: number) => (unit > 1 ? " Counts beside the lamps are exact." : "");

  return (
    <TooltipLayer className="grid gap-4 xl:grid-cols-2">
      <Figure
        id="states"
        title={statesHeading(states)}
        description={
          first
            ? `${first.name} has ${formatNumber(first.open)} of the ${formatNumber(mix.HD)} open heavy-duty sites${
                first.planned && hdPlanned
                  ? ` and ${formatNumber(first.planned)} of the ${formatNumber(hdPlanned)} planned`
                  : ""
              }.`
            : undefined
        }
        bodyClassName="flex flex-col px-0"
        legend={
          <Legend
            items={[
              { kind: "hd", label: "Open" },
              { kind: "hd-planned", label: "Planned" },
            ]}
          />
        }
        note={`${lampUnitNote(hdUnit, "site")}${rounding(hdUnit)}`}
      >
        <RankTable
          kind="hd"
          unit={hdUnit}
          caption="Open and planned heavy-duty sites by state"
          rows={rows(states.hd, "hd")}
          nameHead="State"
          valueHead="Open"
          plannedHead="Planned"
          heads={["Ports"]}
        />
        {first && second && second.open > 0 && perSite(second) < perSite(first) ? (
          <p className="mt-auto px-5 pt-6 text-ink-2">
            Count ports as well as sites. {second.name}&rsquo;s {plural(second.open, "heavy-duty site")}{" "}
            {second.open === 1 ? "has" : "have"} {plural(second.ports, "fast port")} between them;{" "}
            {first.name}&rsquo;s {formatNumber(first.open)} have {formatNumber(first.ports)}.
          </p>
        ) : null}
      </Figure>

      <Figure
        title={`Medium-duty sites, the ${states.md.length} states with the most`}
        description={
          leader
            ? `${leader.name} has the most medium-duty sites, ${formatNumber(leader.sites)}.${
                leader.networkSites > leader.sites / 2
                  ? ` ${leader.network} runs ${leader.networkSites === leader.sites ? "all of them" : formatNumber(leader.networkSites)}.`
                  : ""
              }`
            : undefined
        }
        actions={
          <Link href="/states" className={buttonClass("outline", "sm")}>
            Every state, ranked
          </Link>
        }
        bodyClassName="flex flex-col px-0"
        legend={
          <Legend
            items={[
              { kind: "md", label: "Open" },
              { kind: "md-planned", label: "Planned" },
            ]}
          />
        }
        note={`${lampUnitNote(mdUnit, "site")}${rounding(mdUnit)}`}
      >
        <RankTable
          kind="md"
          unit={mdUnit}
          caption={`The ${states.md.length} states with the most open medium-duty sites`}
          rows={rows(states.md, "md")}
          nameHead="State"
          valueHead="Open"
          plannedHead="Planned"
          heads={["Ports"]}
        />
        {none.text ? (
          <p className="mt-auto px-5 pt-6 text-ink-2">
            {none.text} {none.many ? "have" : "has"} no open site marked for trucks of either class: no record
            there says a truck can reach a site, which is not the same as saying none can.
          </p>
        ) : null}
      </Figure>
    </TooltipLayer>
  );
}
