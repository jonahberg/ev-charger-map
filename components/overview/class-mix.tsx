import { ClassBar, CLASS_ORDER } from "@/components/charts/class-bar";
import { Badge, Figure, Legend } from "@/components/charts/figure";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { VEHICLE_CLASS_DETAIL } from "@/lib/data/labels";
import { formatShare, mixHeading, type Overview } from "@/lib/data/overview";
import { formatNumber } from "@/lib/format";
import { Block, Body, Heading, Lead, Panel } from "./layout";

/** Section 1: what the vehicle class field says, and how much it leaves out. */
export function ClassMix({ overview }: { overview: Overview }) {
  const { mix, date } = overview;
  const trucks = mix.HD + mix.MD;

  return (
    <Block id="vehicle-class">
      <Heading className="max-w-[24ch]">{mixHeading(mix)}</Heading>
      <div className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <TooltipLayer className="flex">
          <Figure
            n={2}
            title="Open public fast-charging sites by vehicle class"
            asOf={date}
            className="w-full"
            bodyClassName="flex flex-col justify-center"
            legend={
              <Legend
                items={[
                  { kind: "hd", label: "Heavy-duty" },
                  { kind: "md", label: "Medium-duty" },
                  { kind: "gray", label: "Light-duty only" },
                  { kind: "faint", label: "Not reported" },
                ]}
              />
            }
          >
            <ClassBar counts={mix} />
          </Figure>
        </TooltipLayer>

        <Panel>
          <Lead className="mt-0">
            Federal records say a medium-duty truck can reach {formatNumber(trucks)} open sites,{" "}
            {formatShare(trucks, mix.total)} of {formatNumber(mix.total)}, and a heavy-duty truck{" "}
            {formatNumber(mix.HD)} of them.
            {mix.none > 0
              ? " A blank class means not reported, not cars only, so every truck count on this site is a floor."
              : null}
          </Lead>

          <table className="mt-8 w-full border-collapse text-left text-[0.9375rem]">
            <caption className="sr-only">
              Open public fast-charging sites by the record&rsquo;s vehicle class
            </caption>
            <thead>
              <tr className="note border-b border-line-strong text-ink-3">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Vehicle class
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Sites
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Share
                </th>
              </tr>
            </thead>
            <tbody>
              {CLASS_ORDER.map((item) => (
                <tr key={item.key} className="border-b border-line-strong">
                  <th scope="row" className="py-2.5 pr-3 font-normal">
                    <span className="flex items-start gap-3">
                      <Badge n={item.n} className="mt-0.5" />
                      <span>
                        <span className="font-medium">{item.label}</span>
                        <span className="block text-sm text-ink-2">{VEHICLE_CLASS_DETAIL[item.key]}</span>
                      </span>
                    </span>
                  </th>
                  <td className="num py-2.5 pr-3 text-right align-top">{formatNumber(mix[item.key])}</td>
                  <td className="num py-2.5 text-right align-top text-ink-2">
                    {formatShare(mix[item.key], mix.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="mt-4 grid gap-x-12 border-t border-line-strong pt-2 md:grid-cols-2">
        <Body>
          AFDC defines the class as the largest vehicle that &ldquo;can physically access&rdquo; the site and
          says it &ldquo;does not take into account station capacity or other considerations&rdquo;. Real
          truck hubs carry the tag, and so do some small chargers at gas stations, so every table here shows
          each site&rsquo;s power and ports beside it. AFDC moved Class 6 from heavy- to medium-duty in
          October 2024.
        </Body>
        <Body>
          These are open public sites. {formatNumber(overview.plannedAll)} more are planned and{" "}
          {formatNumber(overview.unavailableAll)} are temporarily unavailable. The data also lists{" "}
          {formatNumber(overview.privateSites)} private sites, such as fleet depots. Federal records miss many
          of those, so they stay out of every public count here.
        </Body>
      </div>
    </Block>
  );
}
