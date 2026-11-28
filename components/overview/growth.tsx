import { Figure, Legend } from "@/components/charts/figure";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { YearColumns, YearTable } from "@/components/charts/year-columns";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { formatShare, growthHeading, joinNames, type Overview } from "@/lib/data/overview";
import { formatDate, formatNumber, plural } from "@/lib/format";
import { Block, Body, Heading, Lead } from "./layout";

/** Section 3: sites marked for trucks by the year they opened. */
export function Growth({ overview }: { overview: Overview }) {
  const { growth, date } = overview;
  const { peak } = growth;
  const peakNetworks = peak?.networks ?? [];
  const peakFromTop = peakNetworks.reduce((sum, network) => sum + network.count, 0);
  const peakPartial = peak?.year === growth.latestYear;

  return (
    <Block id="growth">
      <Heading className="max-w-[28ch]">{growthHeading(growth)}</Heading>

      <div className="mt-10 grid gap-x-12 gap-y-10 sm:mt-14 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <Tabs defaultValue="chart">
          <Figure
            n={4}
            title="Open sites marked for trucks, by year opened"
            asOf={date}
            legend={
              <Legend
                items={[
                  { kind: "hd", label: "Heavy-duty" },
                  { kind: "md", label: "Medium-duty" },
                ]}
              />
            }
            footer={
              <div className="border-t border-line-strong px-4">
                <TabsList aria-label="Show Figure 4 as">
                  <TabsTab value="chart">Chart</TabsTab>
                  <TabsTab value="table">Table</TabsTab>
                </TabsList>
              </div>
            }
          >
            <TabsPanel value="chart" keepMounted>
              <TooltipLayer>
                <YearColumns growth={growth} />
              </TooltipLayer>
              <div className="sr-only">
                <YearTable growth={growth} />
              </div>
            </TabsPanel>
            <TabsPanel value="table">
              <YearTable growth={growth} />
            </TabsPanel>
          </Figure>
        </Tabs>

        <div className="lg:border-l lg:border-line-strong lg:pl-10">
          {peak && peak.count > 0 ? (
            <Lead className="mt-0">
              {peak.year} {peakPartial ? "has" : "had"} the most{peakPartial ? " so far" : ""},{" "}
              {formatNumber(peak.count)}.
              {peakNetworks.length === 2 && peakFromTop > peak.count / 2
                ? ` Two networks, ${joinNames(peakNetworks.map((network) => network.name))}, account for ${formatNumber(peakFromTop)} of them.`
                : ""}
            </Lead>
          ) : null}
          {peak && peak.all > 0 ? (
            <Body>
              Sites marked for trucks were {formatShare(peak.count, peak.all)} of the {formatNumber(peak.all)}{" "}
              public fast-charging sites that opened in {peak.year}.
            </Body>
          ) : null}
          <Body>
            The figure counts today&rsquo;s records by the open date each one lists. It cannot show when a
            record gained its truck tag, sites that have closed are gone from the data, and AFDC says some
            open dates are approximate.{" "}
            {growth.undated === 0
              ? "Every open site marked for trucks lists an open date."
              : `${plural(growth.undated, "open site")} marked for trucks ${growth.undated === 1 ? "lists" : "list"} no open date and ${growth.undated === 1 ? "is" : "are"} left out.`}
          </Body>
          <Body>
            {growth.latestYear} counts sites opened through {formatDate(growth.through, "long")}. AFDC
            refreshes networked sites daily and checks the rest every year or two, so recent years can still
            grow.
          </Body>
        </div>
      </div>
    </Block>
  );
}
