import Link from "next/link";
import { STATUS_LABEL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import type { Status, VehicleClass } from "@/lib/data/types";
import { formatPower, plural } from "@/lib/format";
import { formatMiles } from "@/lib/geo/distance";
import { sitePlace } from "@/lib/seo";
import { ClassMark } from "./class-mark";

/** Was defined beside the removed site page (app/sites/[id]/data.ts). */
export interface NearbySite {
  id: number;
  name: string;
  city: string;
  state: string;
  vehicleClass: VehicleClass;
  status: Status;
  maxKw: number;
  ports: number;
  miles: number;
}

/** The closest public truck sites, by great-circle distance, as a ruled list edge to edge in its card. */
export function NearestList({ sites }: { sites: NearbySite[] }) {
  if (sites.length === 0) {
    return (
      <p className="border-t border-line px-5 py-4 text-ink-2">No other public truck sites are on record.</p>
    );
  }
  return (
    <ol className="border-t border-line-strong">
      {sites.map((site) => (
        <li key={site.id} className="border-b border-line last:border-b-0">
          <Link
            href={`/sites/${site.id}`}
            className="group grid grid-cols-[0.875rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-5 py-3 transition-colors hover:bg-paper"
          >
            <span className="grid h-3 place-items-center self-center">
              <ClassMark vehicleClass={site.vehicleClass} planned={site.status === "P"} />
            </span>
            <span className="min-w-0">
              <span className="block font-medium group-hover:underline">{site.name}</span>
              <span className="block text-sm text-ink-2">
                {sitePlace(site)}. {VEHICLE_CLASS_LABEL[site.vehicleClass ?? "none"]},{" "}
                {STATUS_LABEL[site.status].toLowerCase()},{" "}
                <span className="num">{plural(site.ports, "port")}</span>
                {site.maxKw > 0 ? (
                  <>
                    {" "}
                    at up to <span className="num">{formatPower(site.maxKw)}</span>
                  </>
                ) : null}
              </span>
            </span>
            <span className="num text-right text-sm whitespace-nowrap">{formatMiles(site.miles)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
