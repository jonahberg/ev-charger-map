import type { ReactNode } from "react";
import { CONNECTOR_LABEL, facilityName, networkName, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import { fundingName } from "@/lib/data/site-page";
import { hasMegawatt } from "@/lib/data/stats";
import type { Station } from "@/lib/data/types";
import { formatDate, formatNumber, formatPower, plural } from "@/lib/format";
import { LampGrid } from "@/components/ui/lamps";
import { ClassMark } from "./class-mark";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-b border-line px-5 py-3 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="note pt-1">{label}</dt>
      <dd className="leading-relaxed">{children}</dd>
    </div>
  );
}

function Detail({ children }: { children: ReactNode }) {
  return <span className="mt-0.5 block text-sm text-ink-2">{children}</span>;
}

const CLASS_RANGE = { HD: "Class 7–8", MD: "Class 3–6", LD: "Class 1–2" } as const;

function status(site: Station): { text: string; detail?: string } {
  if (site.status === "E") {
    return {
      text: site.opened ? `Open since ${formatDate(site.opened)}` : "Open, opening date not reported",
    };
  }
  if (site.status === "P") {
    return {
      text: site.expected ? `Planned, expected to open ${formatDate(site.expected)}` : "Planned",
      detail: "Planned means permitted or under construction. AFDC calls expected dates estimates.",
    };
  }
  return {
    text: site.expected
      ? `Temporarily unavailable, expected to reopen ${formatDate(site.expected)}`
      : "Temporarily unavailable",
  };
}

/** AFDC's own wording for its access values. */
function access(site: Station): { text: string; detail?: string } {
  if (site.access === "private") {
    return {
      text: "Private",
      detail: "AFDC uses this for sites reserved for fleets, workplaces and apartment buildings.",
    };
  }
  if (site.restricted) {
    return {
      text: "Public, restricted",
      detail: "Reserved for patrons of a business, such as hotel guests or shoppers.",
    };
  }
  return { text: "Public" };
}

/** Everything the federal record says about one site, as a ruled list edge to edge in its card. */
export function RecordSheet({ site }: { site: Station }) {
  const state = status(site);
  const entry = access(site);
  const mcs = site.portGroups
    .filter((group) => group.connector === "MCS")
    .reduce((sum, group) => sum + group.count, 0);
  const planned = site.status === "P";
  return (
    <dl className="border-t border-line-strong">
      <Row label="Vehicle class">
        {site.vehicleClass ? (
          <>
            <span className="flex items-center gap-2.5 font-medium">
              <ClassMark vehicleClass={site.vehicleClass} megawatt={hasMegawatt(site)} />
              {VEHICLE_CLASS_LABEL[site.vehicleClass]} ({CLASS_RANGE[site.vehicleClass]})
            </span>
            <Detail>
              The largest vehicle that can physically reach the site, in AFDC&rsquo;s words. It does not take
              capacity into account.
            </Detail>
          </>
        ) : (
          <>
            <span className="flex items-center gap-2.5 font-medium">
              <ClassMark vehicleClass={null} />
              Not reported
            </span>
            <Detail>The record leaves this field blank. Blank does not mean cars only.</Detail>
          </>
        )}
      </Row>
      <Row label="Status">
        {state.text}
        {state.detail ? <Detail>{state.detail}</Detail> : null}
      </Row>
      <Row label="Access">
        {entry.text}
        {entry.detail ? <Detail>{entry.detail}</Detail> : null}
      </Row>
      <Row label="Fast charging">
        {site.ports > 0 ? (
          <div className="mb-3 pt-1">
            <LampGrid
              segments={[
                { count: mcs, color: "var(--ink)", hollow: planned },
                { count: Math.max(0, site.ports - mcs), color: "var(--ink-3)", hollow: planned },
              ]}
            />
            <p className="note mt-2">
              One lamp is one fast port{mcs > 0 ? "; the bright ones are megawatt (MCS) ports" : ""}
              {planned ? ". Hollow because the site is planned" : ""}.
            </p>
          </div>
        ) : null}
        {site.portGroups.length > 0 ? (
          <table className="w-full max-w-[28rem] border-collapse text-left">
            <thead>
              <tr className="note border-b border-line">
                <th scope="col" className="pr-4 pb-1.5 text-right font-normal">
                  Ports
                </th>
                <th scope="col" className="pr-4 pb-1.5 text-right font-normal">
                  Rated power
                </th>
                <th scope="col" className="pb-1.5 font-normal">
                  Connector
                </th>
              </tr>
            </thead>
            <tbody>
              {site.portGroups.map((group) => (
                <tr key={`${group.connector}-${group.kw}`} className="border-b border-line last:border-0">
                  <td className="num py-1.5 pr-4 text-right">{formatNumber(group.count)}</td>
                  <td className="num py-1.5 pr-4 text-right">{formatPower(group.kw)}</td>
                  <td className="py-1.5">{CONNECTOR_LABEL[group.connector]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <span className="num">{plural(site.ports, "fast port")}, power not reported</span>
        )}
        {site.portGroups.length > 0 ? (
          <Detail>
            <span className="num">{plural(site.ports, "fast port")}</span> in all. AFDC gives most power
            figures as the rated maximum.
          </Detail>
        ) : null}
      </Row>
      <Row label="Hours">{site.hours ?? "Not reported"}</Row>
      <Row label="Pricing">{site.pricing ?? "Not reported"}</Row>
      <Row label="Network">{networkName(site.network)}</Row>
      <Row label="Site type">{facilityName(site.facility) ?? "Not reported"}</Row>
      <Row label="Funding">
        {site.funding.length > 0 ? (
          <ul>
            {site.funding.map((code) => (
              <li key={code}>{fundingName(code)}</li>
            ))}
          </ul>
        ) : (
          "No federal funding program recorded"
        )}
      </Row>
      {site.phone ? <Row label="Phone">{site.phone}</Row> : null}
      <Row label="Last confirmed">
        {site.confirmed ? `${formatDate(site.confirmed)}, by the Department of Energy` : "Not reported"}
      </Row>
      <Row label="Last changed">{site.updated ? formatDate(site.updated) : "Not reported"}</Row>
      <Row label="Coordinates">
        <span className="num">
          {site.lat.toFixed(5)}, {site.lng.toFixed(5)}
        </span>
      </Row>
      <Row label="AFDC station ID">
        <span className="num">{site.id}</span>
      </Row>
    </dl>
  );
}
