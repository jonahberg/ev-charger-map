import { Figure, Legend } from "@/components/charts/figure";
import { PortStrip } from "@/components/charts/port-strip";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { megawattHeading, portSummary, statusText, type Overview } from "@/lib/data/overview";
import { formatNumber } from "@/lib/format";
import { Block, Body, Heading, Lead, Panel } from "./layout";
import { SiteName } from "./site-table";

/** Section 5: the short list of sites with megawatt charging, open and planned. */
export function Megawatt({ overview }: { overview: Overview }) {
  const sites = overview.megawatt;

  return (
    <Block id="megawatt">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel>
          <Heading size="panel">{megawattHeading(sites)}</Heading>
          <Lead>
            Megawatt here means a site with an MCS connector, the Megawatt Charging System built for heavy
            trucks, or any port rated at 1 MW or more.
          </Lead>
          <Body>
            The figure draws every fast port at each site as a square, so the megawatt ports can be seen
            beside the rest. Power and port counts are as the record gives them.
          </Body>
        </Panel>

        {sites.length > 0 ? (
          <TooltipLayer>
            <Figure
              n={6}
              title="Fast ports at megawatt sites, one square each"
              asOf={overview.date}
              legend={
                <Legend
                  items={[
                    { kind: "ink", label: "Megawatt (MCS) port" },
                    { kind: "gray", label: "Other fast port" },
                    { kind: "ink-planned", label: "Planned" },
                  ]}
                />
              }
            >
              <ol className="border-t border-line-strong">
                {sites.map((site, index) => {
                  const other = Math.max(0, site.ports - site.mcsPorts);
                  return (
                    <li
                      key={site.id}
                      className="grid gap-x-6 gap-y-3 border-b border-line-strong py-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]"
                      data-tip={tip({
                        title: site.name,
                        lines: portSummary(site.groups).map((line) => ({ value: line, label: "" })),
                        note: statusText(site),
                      })}
                    >
                      <div>
                        <SiteName site={site} badge={index + 1} />
                        <p className="mt-1 pl-[1.875rem] text-sm text-ink-2">{statusText(site)}</p>
                      </div>
                      <div>
                        <PortStrip mcs={site.mcsPorts} other={other} planned={site.status === "P"} />
                        <p className="num mt-2.5 text-sm text-ink-2">
                          {portSummary(site.groups).join(", ") || `${formatNumber(site.ports)} fast ports`}
                          {site.status === "P" ? ". Planned, drawn hollow" : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Figure>
          </TooltipLayer>
        ) : null}
      </div>
    </Block>
  );
}
