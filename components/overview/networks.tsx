import { Figure } from "@/components/charts/figure";
import { RankTable, type RankRow } from "@/components/charts/rank-table";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { networksHeading, type NetworkTable, type Overview } from "@/lib/data/overview";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { lampScaleNote, lampUnit } from "@/lib/lamp-scale";

/** Lamps the network with the most ports may use; the tables run the full width. */
const ROOM = 32;

function rows(table: NetworkTable, kind: "hd" | "md"): RankRow[] {
  return table.rows.map((row) => ({
    key: row.key,
    label: (
      <span className="whitespace-nowrap">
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

const INDEPENDENT =
  "* Independent groups the sites whose records list no network. Separate operators run them.";

/** The networks behind the truck sites, ranked by fast ports. */
export function Networks({ overview }: { overview: Overview }) {
  const { hd, md } = overview.networks;
  const topByPorts = hd.rows.find((row) => !row.independent);
  const topBySites = [...hd.rows]
    .filter((row) => !row.independent)
    .sort((a, b) => b.sites - a.sites || b.ports - a.ports)[0];
  const mdTop = md.rows.find((row) => !row.independent);
  // One unit for both tables, so the same run of lamps means the same number of ports in each.
  const unit = lampUnit(Math.max(1, ...[...hd.rows, ...md.rows].map((row) => row.ports)), ROOM);
  const hdUnit = unit;
  const mdUnit = unit;
  const unitNote = (value: number) => lampScaleNote(value, "fast port");

  return (
    <TooltipLayer className="flex flex-col gap-4">
      <Figure
        id="networks"
        title={networksHeading(hd, md)}
        description="Networks at open heavy-duty sites, ranked by fast ports, because a count of sites weighs a small charger at a gas station the same as a large hub."
        bodyClassName="flex flex-col px-0"
        note={unitNote(hdUnit)}
      >
        <RankTable
          kind="hd"
          unit={hdUnit}
          caption="Networks at open heavy-duty sites, by fast ports"
          rows={rows(hd, "hd")}
          nameHead="Network"
          valueHead="Ports"
          heads={["Sites", "States", "Top power"]}
        />
        <div className="mt-auto space-y-3 px-5 pt-6 text-ink-2">
          {topByPorts && topBySites && topBySites.key !== topByPorts.key ? (
            <p>
              {topBySites.name} has more sites, {formatNumber(topBySites.sites)}, with{" "}
              {plural(topBySites.ports, "fast port")} between them at up to {formatPower(topBySites.maxKw)}.
            </p>
          ) : null}
          {hd.rows.some((row) => row.independent) ? <p className="note">{INDEPENDENT}</p> : null}
        </div>
      </Figure>

      <Figure
        title={
          mdTop
            ? `Among the ${formatNumber(md.sites)} medium-duty sites, ${mdTop.name} has the most fast ports, ${formatNumber(mdTop.ports)}, across ${plural(mdTop.sites, "site")} in ${plural(mdTop.states, "state")}`
            : "Networks at open medium-duty sites"
        }
        description={`Networks at open medium-duty sites, ranked the same way: ${plural(md.sites, "site")} with ${plural(md.ports, "fast port")} in all.`}
        bodyClassName="flex flex-col px-0"
        note={unitNote(mdUnit)}
      >
        <RankTable
          kind="md"
          unit={mdUnit}
          caption="Networks at open medium-duty sites, by fast ports"
          rows={rows(md, "md")}
          nameHead="Network"
          valueHead="Ports"
          heads={["Sites", "States", "Top power"]}
          footer={
            md.other ? (
              <tr className="border-t border-line text-ink-2">
                <th scope="row" className="py-2.5 pr-3 pl-5 font-normal whitespace-nowrap">
                  {plural(md.other.networks, "other network")}
                </th>
                <td className="num py-2.5 pr-3 text-right">{formatNumber(md.other.ports)}</td>
                <td aria-hidden />
                <td className="num py-2.5 pr-3 text-right">{formatNumber(md.other.sites)}</td>
                <td />
                <td className="pr-5" />
              </tr>
            ) : null
          }
        />
        {md.rows.some((row) => row.independent) ? (
          <p className="note mt-auto px-5 pt-6">{INDEPENDENT}</p>
        ) : null}
      </Figure>
    </TooltipLayer>
  );
}
