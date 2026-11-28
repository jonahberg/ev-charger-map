import { Figure, Legend } from "@/components/charts/figure";
import { RankTable, type RankRow } from "@/components/charts/rank-table";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { networksHeading, type NetworkTable, type Overview } from "@/lib/data/overview";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { Block, Body, Heading, Lead, Panel } from "./layout";

function rows(table: NetworkTable, kind: "hd" | "md"): RankRow[] {
  return table.rows.map((row) => ({
    key: row.key,
    label: (
      <span>
        {row.name}
        {row.independent ? <span className="text-ink-3">*</span> : null}
      </span>
    ),
    value: row.ports,
    cells: [formatNumber(row.sites), formatNumber(row.states), formatPower(row.maxKw)],
    tip: tip({
      title: row.name,
      lines: [
        { value: formatNumber(row.ports), label: "fast ports", kind },
        { value: formatNumber(row.sites), label: row.sites === 1 ? "site" : "sites" },
        { value: formatNumber(row.states), label: row.states === 1 ? "state" : "states" },
        { value: formatPower(row.maxKw), label: "top power" },
      ],
    }),
  }));
}

/** Section 4: the networks behind the truck sites, by fast ports. */
export function Networks({ overview }: { overview: Overview }) {
  const { hd, md } = overview.networks;
  const topByPorts = hd.rows.find((row) => !row.independent);
  const topBySites = [...hd.rows]
    .filter((row) => !row.independent)
    .sort((a, b) => b.sites - a.sites || b.ports - a.ports)[0];
  const independent = [...hd.rows, ...md.rows].some((row) => row.independent);
  const mdTop = md.rows.find((row) => !row.independent);

  return (
    <Block id="networks">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <Panel>
          <Heading size="panel">{networksHeading(hd, md)}</Heading>
          {topByPorts && topBySites && topBySites.key !== topByPorts.key ? (
            <Lead>
              {topBySites.name} has more sites, {formatNumber(topBySites.sites)}, with{" "}
              {plural(topBySites.ports, "fast port")} between them at up to {formatPower(topBySites.maxKw)}.
            </Lead>
          ) : null}
          <Body>
            Both tables rank networks by fast ports at their open sites, because a count of sites weighs a
            small charger at a gas station the same as a large hub.
          </Body>
          {mdTop ? (
            <Body>
              Among the {formatNumber(md.sites)} medium-duty sites, {mdTop.name} has the most fast ports,{" "}
              {formatNumber(mdTop.ports)}, across {plural(mdTop.sites, "site")} in{" "}
              {plural(mdTop.states, "state")}.
            </Body>
          ) : null}
          {independent ? (
            <Body className="mt-auto pt-8 text-sm">
              * Independent groups the sites whose records list no network. Separate operators run them.
            </Body>
          ) : null}
        </Panel>

        <TooltipLayer>
          <Figure
            n={5}
            title="Networks at open sites marked for trucks"
            asOf={overview.date}
            bodyClassName="space-y-10"
            legend={
              <Legend
                items={[
                  { kind: "hd", label: "Fast ports, heavy-duty" },
                  { kind: "md", label: "Fast ports, medium-duty" },
                ]}
              />
            }
          >
            <div className="min-w-0">
              <p className="note text-ink-2">
                Heavy-duty, {plural(hd.sites, "site")}, {plural(hd.ports, "fast port")}
              </p>
              <RankTable
                kind="hd"
                caption="Networks at open heavy-duty sites, by fast ports"
                rows={rows(hd, "hd")}
                nameHead="Network"
                valueHead="Ports"
                heads={["Sites", "States", "Top power"]}
              />
            </div>
            <div className="min-w-0">
              <p className="note text-ink-2">
                Medium-duty, {plural(md.sites, "site")}, {plural(md.ports, "fast port")}
              </p>
              <RankTable
                kind="md"
                caption="Networks at open medium-duty sites, by fast ports"
                rows={rows(md, "md")}
                nameHead="Network"
                valueHead="Ports"
                heads={["Sites", "States", "Top power"]}
                footer={
                  md.other ? (
                    <tr className="text-ink-2">
                      <th scope="row" className="py-2 pr-3 font-normal">
                        {plural(md.other.networks, "other network")}
                      </th>
                      <td aria-hidden />
                      <td className="num py-2 pr-3 text-right">{formatNumber(md.other.ports)}</td>
                      <td className="num py-2 pr-3 text-right">{formatNumber(md.other.sites)}</td>
                      <td />
                      <td />
                    </tr>
                  ) : null
                }
              />
            </div>
          </Figure>
        </TooltipLayer>
      </div>
    </Block>
  );
}
