import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/charts/figure";
import { Lamp, type LampKind } from "@/components/ui/lamps";
import { portSummary, statusText, type SiteRow } from "@/lib/data/overview";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower } from "@/lib/format";

function classKind(site: SiteRow): LampKind {
  const heavy = site.vehicleClass === "HD";
  if (site.status === "P") return heavy ? "hd-planned" : "md-planned";
  return heavy ? "hd" : "md";
}

const CLASS_TEXT: Record<string, string> = { HD: "Heavy-duty", MD: "Medium-duty", LD: "Light-duty only" };

/** A link to a site's own page, with its place under the name. */
export function SiteName({ site, badge }: { site: SiteRow; badge?: number }) {
  return (
    <span className="flex items-start gap-3">
      {badge ? <Badge n={badge} className="mt-0.5" /> : null}
      <span>
        <Link href={`/sites/${site.id}`} className="font-medium underline-offset-4 hover:underline">
          {site.name}
        </Link>
        <span className="block text-sm text-ink-2">
          {site.city}, {site.state}
        </span>
      </span>
    </span>
  );
}

/**
 * Sites as a reference table: each one's power and ports beside its tag, so
 * readers can judge the federal record for themselves. It runs edge to edge in
 * its card and scrolls sideways inside it on a narrow screen.
 */
export function SiteTable({
  sites,
  caption,
  showClass = false,
  badges,
  className,
}: {
  sites: SiteRow[];
  caption: string;
  showClass?: boolean;
  /** Numbered badges for some rows, by site id, matching marks on a map. */
  badges?: Map<number, number>;
  className?: string;
}) {
  const head = (label: ReactNode, right = false) => (
    <th
      scope="col"
      className={cx("py-2.5 pr-4 font-normal whitespace-nowrap first:pl-5 last:pr-5", right && "text-right")}
    >
      {label}
    </th>
  );
  return (
    <div className={cx("overflow-x-auto", className)}>
      <table className="w-full min-w-[54rem] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="note border-y border-line-strong">
            {head("Site")}
            {showClass ? head("Marked for") : null}
            {head("Network")}
            {head("Status")}
            {head("Top power", true)}
            {head("Fast ports", true)}
            {head("Ports by connector")}
          </tr>
        </thead>
        <tbody>
          {sites.map((site) => (
            <tr key={site.id} className="border-b border-line align-top last:border-b-0 hover:bg-paper">
              <th scope="row" className="py-3 pr-4 pl-5 font-normal">
                <SiteName site={site} badge={badges?.get(site.id)} />
              </th>
              {showClass ? (
                <td className="py-3 pr-4 whitespace-nowrap text-ink-2">
                  <span className="flex items-center gap-2">
                    <Lamp kind={classKind(site)} />
                    {CLASS_TEXT[site.vehicleClass ?? ""] ?? "Not reported"}
                  </span>
                </td>
              ) : null}
              <td className="py-3 pr-4 text-ink-2">{site.network}</td>
              <td className="py-3 pr-4 text-ink-2">{statusText(site)}</td>
              <td className="num py-3 pr-4 text-right whitespace-nowrap">{formatPower(site.maxKw)}</td>
              <td className="num py-3 pr-4 text-right">{formatNumber(site.ports)}</td>
              <td className="num py-3 pr-5 text-sm text-ink-2">
                {site.groups.length ? (
                  <ul>
                    {portSummary(site.groups).map((line) => (
                      <li key={line} className="whitespace-nowrap">
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : (
                  "Not reported"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
