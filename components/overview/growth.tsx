import { Figure, Legend } from "@/components/charts/figure";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { YearColumns, YearTable } from "@/components/charts/year-columns";
import { Card, CardTitle } from "@/components/page";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { formatShare, growthHeading, joinNames, type Overview } from "@/lib/data/overview";
import { formatDate, formatNumber, plural } from "@/lib/format";

/** Sites marked for trucks by the year they opened, and what the dates can and cannot show. */
export function Growth({ overview }: { overview: Overview }) {
  const { growth } = overview;
  const { peak } = growth;
  const peakNetworks = peak?.networks ?? [];
  const peakFromTop = peakNetworks.reduce((sum, network) => sum + network.count, 0);
  const peakPartial = peak?.year === growth.latestYear;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Tabs defaultValue="chart" className="flex min-w-0">
        <Figure
          id="growth"
          className="w-full"
          title={growthHeading(growth)}
          description={`Open sites marked for trucks, by the year their record says they opened. ${growth.latestYear} runs to ${formatDate(growth.through, "long")}.`}
          actions={
            <TabsList aria-label="Show the years as">
              <TabsTab value="chart">Chart</TabsTab>
              <TabsTab value="table">Table</TabsTab>
            </TabsList>
          }
          legend={
            <Legend
              items={[
                { kind: "hd", label: "Heavy-duty" },
                { kind: "md", label: "Medium-duty" },
              ]}
            />
          }
          note="One lamp is one site. Amber lamps are the heavy-duty sites among them."
          bodyClassName="flex flex-col justify-end"
        >
          <TabsPanel value="chart" keepMounted>
            <TooltipLayer>
              <YearColumns growth={growth} />
            </TooltipLayer>
            <div className="sr-only">
              <YearTable growth={growth} />
            </div>
          </TabsPanel>
          <TabsPanel value="table" className="-mx-5">
            <YearTable growth={growth} />
          </TabsPanel>
        </Figure>
      </Tabs>

      <Card className="flex flex-col p-5">
        <CardTitle title="What the open dates show" />
        {peak && peak.count > 0 ? (
          <p className="mt-4 text-[1.0625rem] leading-snug">
            {peak.year} {peakPartial ? "has" : "had"} the most{peakPartial ? " so far" : ""},{" "}
            {formatNumber(peak.count)}.
            {peakNetworks.length === 2 && peakFromTop > peak.count / 2
              ? ` Two networks, ${joinNames(peakNetworks.map((network) => network.name))}, account for ${formatNumber(peakFromTop)} of them.`
              : ""}
          </p>
        ) : null}
        {peak && peak.all > 0 ? (
          <p className="mt-3 text-ink-2">
            Sites marked for trucks were {formatShare(peak.count, peak.all)} of the {formatNumber(peak.all)}{" "}
            public fast-charging sites that opened in {peak.year}.
          </p>
        ) : null}
        <p className="mt-3 text-ink-2">
          The chart counts today&rsquo;s records by the open date each one lists. It cannot show when a record
          gained its truck tag, sites that have closed are gone from the data, and AFDC says some open dates
          are approximate.{" "}
          {growth.undated === 0
            ? "Every open site marked for trucks lists an open date."
            : `${plural(growth.undated, "open site")} marked for trucks ${growth.undated === 1 ? "lists" : "list"} no open date and ${growth.undated === 1 ? "is" : "are"} left out.`}
        </p>
        <p className="mt-auto pt-3 text-ink-2">
          {growth.latestYear} counts sites opened through {formatDate(growth.through, "long")}. AFDC refreshes
          networked sites daily and checks the rest every year or two, so recent years can still grow.
        </p>
      </Card>
    </div>
  );
}
