import { ExpectedDates } from "@/components/charts/expected-dates";
import { Figure, Legend } from "@/components/charts/figure";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { Card, CardTitle } from "@/components/page";
import { plannedHeading, type Overview } from "@/lib/data/overview";
import { formatNumber, plural } from "@/lib/format";
import { SiteTable } from "./site-table";

/** Planned truck sites and the opening dates their records expect. */
export function PlannedDates({ overview }: { overview: Overview }) {
  const { planned, date } = overview;
  const total = planned.sites.length;

  return (
    <TooltipLayer className="flex">
      <Figure
        id="planned"
        className="w-full"
        title={plannedHeading(planned)}
        description={
          total > 0
            ? `${plural(planned.hd, "is", "are")} marked for heavy-duty trucks and ${formatNumber(planned.md)} for medium-duty. AFDC counts a site as planned when it is “permitted or under construction”.`
            : undefined
        }
        legend={
          total > 0 ? (
            <Legend
              items={[
                { kind: "hd-planned", label: "Heavy-duty, planned" },
                { kind: "md-planned", label: "Medium-duty, planned" },
              ]}
            />
          ) : undefined
        }
        note={
          total > 0
            ? "One lamp is one site, in the quarter its record expects it to open. The line is the day the records were read: passed dates sit to its left."
            : undefined
        }
        bodyClassName="flex flex-col"
      >
        {total > 0 ? (
          <>
            <ExpectedDates sites={planned.sites} date={date} passed={planned.passed} />
            <p className="mt-auto pt-6 text-ink-2">
              A passed date can mean a delay or a record nobody has updated; the data does not say which.
              {planned.upcoming > 0
                ? ` ${plural(planned.upcoming, "site lists", "sites list")} a date still ahead.`
                : ""}
              {planned.undated > 0 ? ` ${plural(planned.undated, "lists", "list")} no expected date.` : ""}
            </p>
          </>
        ) : null}
      </Figure>
    </TooltipLayer>
  );
}

/** Every planned truck site as a reference table. */
export function PlannedTable({ overview }: { overview: Overview }) {
  const { planned } = overview;
  if (planned.sites.length === 0) return null;
  return (
    <Card id="planned-sites">
      <CardTitle
        className="p-5 pb-4"
        title="Every planned truck site, soonest expected first"
        description="Each row gives the record’s power and ports beside its tag."
      />
      <SiteTable sites={planned.sites} caption="Planned sites marked for trucks" showClass />
    </Card>
  );
}
