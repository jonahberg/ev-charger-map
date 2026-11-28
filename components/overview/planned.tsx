import { ExpectedDates } from "@/components/charts/expected-dates";
import { Figure, Legend } from "@/components/charts/figure";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { plannedHeading, type Overview } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { Block, Body, Heading, TableFrame } from "./layout";
import { SiteTable } from "./site-table";

/** Section 6: planned truck sites and the opening dates their records expect. */
export function Planned({ overview }: { overview: Overview }) {
  const { planned, date } = overview;
  if (planned.sites.length === 0) {
    return (
      <Block id="planned">
        <Heading>{plannedHeading(planned)}</Heading>
      </Block>
    );
  }

  return (
    <Block id="planned">
      <Heading className="max-w-[30ch]">{plannedHeading(planned)}</Heading>

      <div className="mt-10 grid gap-x-12 gap-y-10 sm:mt-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <div className="lg:border-r lg:border-line-strong lg:pr-10">
          <p className="text-xl leading-snug">
            {plural(planned.hd, "is", "are")} marked for heavy-duty trucks and {formatNumber(planned.md)} for
            medium-duty. AFDC counts a site as planned when it is &ldquo;permitted or under
            construction&rdquo;.
          </p>
          <Body>
            A passed date can mean a delay or a record nobody has updated; the data does not say which.
            {planned.upcoming > 0
              ? ` ${plural(planned.upcoming, "site lists", "sites list")} a date still ahead.`
              : ""}
            {planned.undated > 0 ? ` ${plural(planned.undated, "lists", "list")} no expected date.` : ""}
          </Body>
        </div>

        <TooltipLayer>
          <Figure
            n={7}
            title="Planned truck sites by expected opening quarter"
            asOf={date}
            legend={
              <Legend
                items={[
                  { kind: "hd-planned", label: "Heavy-duty, planned" },
                  { kind: "md-planned", label: "Medium-duty, planned" },
                ]}
              />
            }
          >
            <ExpectedDates sites={planned.sites} date={date} passed={planned.passed} />
          </Figure>
        </TooltipLayer>
      </div>

      <TableFrame title={`Every planned truck site, soonest expected first`} className="mt-4">
        <SiteTable sites={planned.sites} caption="Planned sites marked for trucks" showClass />
      </TableFrame>
    </Block>
  );
}
