import Link from "next/link";
import { Figure, Legend } from "@/components/charts/figure";
import { RankTable, type RankRow } from "@/components/charts/rank-table";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { places, statesHeading, type Overview, type StateBar } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { Block, Body, Heading, Lead, Panel } from "./layout";

function rows(bars: StateBar[], kind: "hd" | "md"): RankRow[] {
  const word = kind === "hd" ? "heavy-duty" : "medium-duty";
  return bars.map((bar) => ({
    key: bar.code,
    label: (
      <Link href={`/states/${bar.slug}`} className="underline-offset-4 hover:underline">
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

/** Section 2: which states the truck sites are in, and how many have none. */
export function Where({ overview }: { overview: Overview }) {
  const { states, mix, date } = overview;
  const hdPlanned = states.hd.reduce((sum, bar) => sum + bar.planned, 0);
  const [first, second] = states.hd;
  const none = places(states.statesWithoutTruck, states.othersWithoutTruck);
  const leader = states.mdLeader;
  const perSite = (bar: StateBar) => (bar.open ? bar.ports / bar.open : 0);

  return (
    <Block id="states">
      <Heading className="max-w-[30ch]">{statesHeading(states)}</Heading>

      <div className="mt-10 grid gap-4 sm:mt-14 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <TooltipLayer>
          <Figure
            n={3}
            title="Sites marked for trucks, by state"
            asOf={date}
            bodyClassName="grid gap-x-8 gap-y-10 md:grid-cols-2"
            legend={
              <Legend
                items={[
                  { kind: "hd", label: "Heavy-duty, open" },
                  { kind: "hd-planned", label: "Heavy-duty, planned" },
                  { kind: "md", label: "Medium-duty, open" },
                  { kind: "md-planned", label: "Medium-duty, planned" },
                ]}
              />
            }
          >
            <div className="min-w-0">
              <p className="note text-ink-2">Heavy-duty, every state with one</p>
              <RankTable
                kind="hd"
                caption="Open and planned heavy-duty sites by state"
                rows={rows(states.hd, "hd")}
                nameHead="State"
                valueHead="Open"
                plannedHead="Planned"
                heads={["Ports"]}
              />
            </div>
            <div className="min-w-0">
              <p className="note text-ink-2">Medium-duty, top {states.md.length}</p>
              <RankTable
                kind="md"
                caption={`The ${states.md.length} states with the most open medium-duty sites`}
                rows={rows(states.md, "md")}
                nameHead="State"
                valueHead="Open"
                plannedHead="Planned"
                heads={["Ports"]}
              />
            </div>
          </Figure>
        </TooltipLayer>

        <Panel>
          {first ? (
            <Lead className="mt-0">
              {first.name} has {formatNumber(first.open)} of the {formatNumber(mix.HD)} open heavy-duty sites
              {first.planned && hdPlanned
                ? ` and ${formatNumber(first.planned)} of the ${formatNumber(hdPlanned)} planned`
                : ""}
              .
            </Lead>
          ) : null}
          {first && second && second.open > 0 && perSite(second) < perSite(first) ? (
            <Body>
              Count ports as well as sites. {second.name}&rsquo;s {plural(second.open, "heavy-duty site")}{" "}
              {second.open === 1 ? "has" : "have"} {plural(second.ports, "fast port")} between them;{" "}
              {first.name}&rsquo;s {formatNumber(first.open)} have {formatNumber(first.ports)}.
            </Body>
          ) : null}
          {leader ? (
            <Body>
              {leader.name} has the most medium-duty sites, {formatNumber(leader.sites)}.
              {leader.networkSites > leader.sites / 2
                ? ` ${leader.network} runs ${leader.networkSites === leader.sites ? "all of them" : formatNumber(leader.networkSites)}.`
                : ""}
            </Body>
          ) : null}
          {none.text ? (
            <Body>
              {none.text} {none.many ? "have" : "has"} no open site marked for trucks of either class: no
              record there says a truck can reach a site, which is not the same as saying none can.
            </Body>
          ) : null}
          <Link
            href="/states"
            className="mt-auto flex h-16 items-center border border-line-strong px-6 text-xl font-medium tracking-tight transition-colors hover:bg-paper sm:mt-10"
          >
            Every state, ranked
          </Link>
        </Panel>
      </div>
    </Block>
  );
}
