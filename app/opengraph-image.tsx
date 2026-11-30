import { ImageResponse } from "next/og";
import { OG_COLORS, OG_SIZE, OgFrame, ogFonts } from "@/components/seo/og";
import { formatDate } from "@/lib/format";
import { getCheckedDate } from "@/lib/hubs/queries";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = OG_SIZE;
export const contentType = "image/png";

/** The share image for every page without its own. */
export default async function Image() {
  const checked = await getCheckedDate();
  return new ImageResponse(
    <OgFrame topRight={`Checked ${formatDate(checked, "long")}`}>
      <div
        style={{
          display: "flex",
          marginTop: "auto",
          fontSize: 64,
          fontWeight: 500,
          letterSpacing: "-0.045em",
          lineHeight: 1.02,
          maxWidth: 1060,
        }}
      >
        Truck charging hubs in the United States
      </div>
      <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: OG_COLORS.ink3 }}>
        Each hub read from its operator, with its source and the date it was checked.
      </div>
    </OgFrame>,
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}
