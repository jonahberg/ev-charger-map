import { Prose } from "@/components/page";
import { formatNumber } from "@/lib/format";

/** What the corridor pages measure, said plainly. Shared by /corridors and every route page. */
export function CorridorMethod({
  threshold,
  notReportedShare,
}: {
  threshold: number;
  notReportedShare: number;
}) {
  return (
    <Prose>
      <p>
        <strong className="font-medium">Distance is measured along the mapped centerline.</strong> Each
        interstate is drawn from the National Highway Freight Network, end to end. Where the network files a
        shared stretch of road under another route&rsquo;s number, the centerline follows that route&rsquo;s
        road and says so; where the map has no road at all, the line is joined straight and nothing is placed
        on that join.
      </p>
      <p>
        <strong className="font-medium">
          &ldquo;On the route&rdquo; means within {formatNumber(threshold)} miles
        </strong>{" "}
        of the centerline in a straight line, not by road. A site just inside that distance may be a longer
        drive from the nearest exit; a site just outside it may be close to one. The same{" "}
        {formatNumber(threshold)}-mile test decides whether a site is on a phase&rsquo;s corridors.
      </p>
      <p>
        <strong className="font-medium">Counts come from federal station records.</strong> A site counts as
        heavy-duty or medium-duty when its record says a vehicle of that size can physically reach it. The
        field is blank on {formatNumber(notReportedShare)}% of open fast-charging records, and private fleet
        depots are often missing, so real gaps may be shorter than these.
      </p>
      <p>
        <strong className="font-medium">Corridor phases are cumulative.</strong> Phase 2 includes the Phase 1
        corridors, and so on. Lines are drawn by the first phase that includes them, as in the federal map
        files. Hub areas are the shapes in those files; Phases 1 and 2 share one.
      </p>
    </Prose>
  );
}
