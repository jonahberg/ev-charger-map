import {
  CONNECTOR_LABEL,
  facilityName,
  networkName,
  STATUS_LABEL,
  VEHICLE_CLASS_DETAIL,
  VEHICLE_CLASS_LABEL,
} from "@/lib/data/labels";
import type { Station } from "@/lib/data/types";
import { formatDate, formatPower, plural } from "@/lib/format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 border-b border-line py-2.5 text-[0.9375rem]">
      <dt className="text-ink-2">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Everything the federal record says about one site, in the order a dispatcher asks. */
export function SiteDetails({ site }: { site: Station }) {
  const classKey = site.vehicleClass ?? "none";
  const address = [site.street, `${site.city}, ${site.state} ${site.zip ?? ""}`.trim()]
    .filter(Boolean)
    .join(", ");
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem]">
        <span className="flex items-center gap-2 font-semibold">
          <span
            aria-hidden
            className={
              classKey === "HD"
                ? "size-3 rounded-full bg-hd"
                : classKey === "MD"
                  ? "size-3 rounded-full bg-md"
                  : "size-3 rounded-full bg-dust"
            }
          />
          {VEHICLE_CLASS_LABEL[classKey]}
        </span>
        <span className="text-ink-2">{VEHICLE_CLASS_DETAIL[classKey]}</span>
      </p>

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

      <div className="mt-5 flex flex-wrap gap-2 text-sm font-semibold">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-md bg-sign px-3.5 py-2 text-on-sign hover:bg-sign-hover"
        >
          Get directions
        </a>
        <a
          href={`https://afdc.energy.gov/stations#/station/${site.id}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-md border border-line-strong px-3.5 py-2 hover:bg-panel"
        >
          View the federal record
        </a>
      </div>
    </div>
  );
}
