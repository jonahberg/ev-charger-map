import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { OG_COLORS, OG_SIZE, OgFact, OgFrame, OgMark, ogFonts } from "@/components/seo/og";
import { STATUS_LABEL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import { getStation, getTruckSites } from "@/lib/data/queries";
import { parseSiteId } from "@/lib/data/site-page";
import { formatNumber, formatPower } from "@/lib/format";
import { sitePlace } from "@/lib/seo";

export const alt = "A charging site's name, place, vehicle class from its federal record, top power and fast ports";
export const size = OG_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  const sites = await getTruckSites();
  return sites.map((site) => ({ id: String(site.id) }));
}

function nameSize(name: string): number {
  if (name.length <= 26) return 92;
  if (name.length <= 44) return 74;
  return 58;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = parseSiteId((await params).id);
  const station = id === null ? null : await getStation(id);
  if (!station) notFound();

  const classKey = station.vehicleClass ?? "none";
  return new ImageResponse(
    <OgFrame topRight={`AFDC station ${station.id}`}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        <div
          style={{
            display: "flex",
            fontSize: nameSize(station.name),
            fontWeight: 500,
            letterSpacing: "-0.045em",
            lineHeight: 1,
            maxWidth: 1040,
          }}
        >
          {station.name}
        </div>
        <div style={{ display: "flex", marginTop: 20, fontSize: 34, color: OG_COLORS.ink2 }}>
          {sitePlace(station)}. {STATUS_LABEL[station.status]}.
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 44 }}>
        <OgFact
          label="Vehicle class, federal record"
          value={VEHICLE_CLASS_LABEL[classKey]}
          mark={<OgMark vehicleClass={station.vehicleClass} planned={station.status === "P"} />}
        />
        <OgFact label="Top power" value={formatPower(station.maxKw)} />
        <OgFact label="Fast ports" value={formatNumber(station.ports)} />
      </div>
    </OgFrame>,
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}
