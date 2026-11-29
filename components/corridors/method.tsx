import { Card, CardTitle } from "@/components/page";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

/** What the corridor pages measure, said plainly. Shared by /corridors and every route page. */
export function CorridorMethod({
  threshold,
  notReportedShare,
  className,
}: {
  threshold: number;
  notReportedShare: number;
  className?: string;
}) {
  const points = [
    {
      title: "Distance is measured along the mapped centerline.",
      body: (
        <>
          Each interstate is drawn from the National Highway Freight Network, end to end. Where the network
          files a shared stretch of road under another route&rsquo;s number, the centerline follows that
          route&rsquo;s road and says so; where the map has no road at all, the line is joined straight and
          nothing is placed on that join.
        </>
      ),
    },
    {
      title: <>&ldquo;On the route&rdquo; means within {formatNumber(threshold)} miles</>,
      body: (
        <>
          of the centerline in a straight line, not by road. A site just inside that distance may be a longer
          drive from the nearest exit; a site just outside it may be close to one. The same{" "}
          {formatNumber(threshold)}-mile test decides whether a site is on a phase&rsquo;s corridors.
        </>
      ),
    },
    {
      title: "Counts come from federal station records.",
      body: (
        <>
          A site counts as heavy-duty or medium-duty when its record says a vehicle of that size can
          physically reach it. The field is blank on {formatNumber(notReportedShare)}% of open fast-charging
          records, and private fleet depots are often missing, so real gaps may be shorter than these.
        </>
      ),
    },
    {
      title: "Corridor phases are cumulative.",
      body: (
        <>
          Phase 2 includes the Phase 1 corridors, and so on. Lines are drawn by the first phase that includes
          them, as in the federal map files. Hub areas are the shapes in those files; Phases 1 and 2 share
          one.
        </>
      ),
    },
  ];

  return (
    <Card id="method" className={cx("p-5", className)}>
      <CardTitle title="What is measured" />
      <div className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
        {points.map((point, index) => (
          <p key={index} className="max-w-[31rem] leading-relaxed text-ink-2">
            <strong className="font-semibold text-ink">{point.title}</strong> {point.body}
          </p>
        ))}
      </div>
    </Card>
  );
}
