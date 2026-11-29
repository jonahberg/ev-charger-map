import { Figure, Legend } from "@/components/charts/figure";
import { PortStrip } from "@/components/charts/port-strip";
import { megawattHeading, portSummary, statusText, type Overview } from "@/lib/data/overview";
import { formatNumber } from "@/lib/format";
import { SiteName } from "./site-table";

/** The short list of sites with megawatt charging, open and planned, every fast port drawn. */
export function Megawatt({ overview }: { overview: Overview }) {
  const sites = overview.megawatt;

  return (
    <Figure
      id="megawatt"
      title={megawattHeading(sites)}
      description="Megawatt here means a site with an MCS (Megawatt Charging System) connector, or any port rated at 1 MW or more."
      legend={
        sites.length > 0 ? (
          <Legend
            items={[
              { kind: "ink", label: "Megawatt (MCS) port" },
              { kind: "gray", label: "Other fast port" },
              { kind: "ink-planned", label: "Planned" },
            ]}
          />
        ) : undefined
      }
      note={sites.length > 0 ? "One lamp is one fast port, as the record gives them." : undefined}
      bodyClassName="py-0"
    >
      {sites.length > 0 ? (
        <ol>
          {sites.map((site) => {
            const other = Math.max(0, site.ports - site.mcsPorts);
            return (
              <li
                key={site.id}
                className="grid gap-x-6 gap-y-3 border-t border-line py-4 first:border-t-0 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]"
              >
                <div>
                  <SiteName site={site} />
                  <p className="mt-0.5 text-sm text-ink-2">{statusText(site)}</p>
                </div>
                <div className="min-w-0">
                  <PortStrip mcs={site.mcsPorts} other={other} planned={site.status === "P"} />
                  <p className="num mt-2 text-sm text-ink-2">
                    {portSummary(site.groups).join(", ") || `${formatNumber(site.ports)} fast ports`}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="py-5 text-ink-2">
          No site in the records lists an MCS connector or a port of 1 MW or more.
        </p>
      )}
    </Figure>
  );
}
