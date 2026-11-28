import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Swatch, type MarkKind } from "@/components/charts/figure";
import { portSummary, statusText, type SiteRow } from "@/lib/data/overview";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower } from "@/lib/format";

function classKind(site: SiteRow): MarkKind {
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
 * readers can judge the federal record for themselves.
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
  /** Numbered badges for some rows, by site id, matching marks on a figure. */
  badges?: Map<number, number>;
  className?: string;
}) {
  const head = (label: ReactNode, right = false) => (
    <th scope="col" className={cx("py-2.5 pr-4 font-normal last:pr-0", right && "text-right")}>
      {label}
    </th>
  );
  return (
    <div className={cx("overflow-x-auto", className)}>
      <table className="w-full min-w-[52rem] border-collapse text-left text-[0.9375rem]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="note border-b border-line-strong text-ink-3">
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
            <tr key={site.id} className="border-b border-line align-top transition-colors hover:bg-panel">
              <th scope="row" className="py-3 pr-4 font-normal">
                <SiteName site={site} badge={badges?.get(site.id)} />
              </th>
              {showClass ? (
                <td className="py-3 pr-4 whitespace-nowrap text-ink-2">
                  <span className="flex items-center gap-2">
                    <Swatch kind={classKind(site)} />
                    {CLASS_TEXT[site.vehicleClass ?? ""] ?? "Not reported"}
                  </span>
                </td>
              ) : null}
              <td className="py-3 pr-4 text-ink-2">{site.network}</td>
              <td className="py-3 pr-4 text-ink-2">{statusText(site)}</td>
              <td className="num py-3 pr-4 text-right whitespace-nowrap">{formatPower(site.maxKw)}</td>
              <td className="num py-3 pr-4 text-right">{formatNumber(site.ports)}</td>
              <td className="num py-3 text-sm text-ink-2">
                {site.groups.length ? (
                  <ul>
                    {portSummary(site.groups).map((line) => (
                      <li key={line}>{line}</li>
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
