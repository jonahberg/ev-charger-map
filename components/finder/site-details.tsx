import type { ReactNode } from "react";
import {
  CONNECTOR_LABEL,
  facilityName,
  networkName,
  STATUS_LABEL,
  VEHICLE_CLASS_DETAIL,
  VEHICLE_CLASS_LABEL,
} from "@/lib/data/labels";
import type { Station } from "@/lib/data/types";
import { buttonClass } from "@/components/ui/button";
import { formatDate, formatPower, plural } from "@/lib/format";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3 border-b border-line py-2.5 text-[0.9375rem]">
      <dt className="note pt-[0.3rem] text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** The two outside links every site gets: directions and the federal record. */
export function SiteLinks({ site }: { site: Station }) {
  return (
    <>
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`}
        target="_blank"
        rel="noreferrer"
        className={buttonClass("outline", "sm")}
      >
        Get directions
      </a>
      <a
        href={`https://afdc.energy.gov/stations#/station/${site.id}`}
        target="_blank"
        rel="noreferrer"
        className={buttonClass("outline", "sm")}
      >
        View the federal record
      </a>
    </>
  );
}

/**
 * Everything the federal record says about one site, in the order a dispatcher
 * asks. `actions` replaces the default links under the record.
 */
export function SiteDetails({ site, actions }: { site: Station; actions?: ReactNode }) {
  const classKey = site.vehicleClass ?? "none";
  const address = [site.street, `${site.city}, ${site.state} ${site.zip ?? ""}`.trim()]
    .filter(Boolean)
    .join(", ");
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem]">
        <span className="flex items-center gap-2 font-medium">
          <span
            aria-hidden
            className={
              classKey === "HD"
                ? "size-2.5 rounded-full bg-hd"
                : classKey === "MD"
                  ? "size-2 rounded-full bg-md"
                  : "size-1.5 rounded-full bg-dust"
            }
          />
          {VEHICLE_CLASS_LABEL[classKey]}
        </span>
        <span className="text-ink-2">{VEHICLE_CLASS_DETAIL[classKey]}</span>
      </p>
      {classKey === "HD" || classKey === "MD" ? (
        <p className="mt-2 text-[0.8125rem] leading-snug text-ink-3">
          The federal record says a vehicle this size can physically reach the site. It does not account for
          the site&rsquo;s capacity.
        </p>
      ) : null}

      <dl className="mt-4 border-t border-line">
        <Row label="Status">
          {STATUS_LABEL[site.status]}
          {site.status === "E" && site.opened ? ` since ${formatDate(site.opened)}` : ""}
          {site.status === "P" && site.expected ? `, expected ${formatDate(site.expected)}` : ""}
        </Row>
        <Row label="Fast charging">
          {site.portGroups.length > 0 ? (
            <ul className="space-y-0.5">
              {site.portGroups.map((group) => (
                <li key={`${group.connector}-${group.kw}`} className="num">
                  {plural(group.count, "port")} at {formatPower(group.kw)}, {CONNECTOR_LABEL[group.connector]}
                </li>
              ))}
            </ul>
          ) : (
            <span className="num">{plural(site.ports, "fast port")}, power not reported</span>
          )}
        </Row>
        <Row label="Address">{address}</Row>
        <Row label="Hours">{site.hours ?? "Not reported"}</Row>
        <Row label="Network">{networkName(site.network)}</Row>
        {site.facility ? <Row label="Site type">{facilityName(site.facility)}</Row> : null}
        {site.pricing ? <Row label="Pricing">{site.pricing}</Row> : null}
        <Row label="Last checked">
          {site.confirmed ? `${formatDate(site.confirmed)}, by the Department of Energy` : "Not reported"}
        </Row>
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">{actions ?? <SiteLinks site={site} />}</div>
    </div>
  );
}
