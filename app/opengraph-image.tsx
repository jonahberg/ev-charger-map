import { ImageResponse } from "next/og";
import { OG_COLORS, OG_SIZE, OgFrame, ogFonts } from "@/components/seo/og";
import { formatDate, plural } from "@/lib/format";
import { projectUsa, stateShapes, USA_WIDTH, USA_HEIGHT } from "@/lib/geo/usa";
import { getCheckedDate, getHubs } from "@/lib/hubs/queries";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = OG_SIZE;
export const contentType = "image/png";

/** The national card uses the same hubs and Albers projection as the directory. */
export default async function Image() {
  const [checked, hubs, fonts] = await Promise.all([getCheckedDate(), getHubs(), ogFonts()]);
  const open = hubs.filter((hub) => hub.status === "open");
  const confirmed = open.filter((hub) => hub.confidence === "confirmed").length;
  const states = new Set(open.map((hub) => hub.state)).size;
  return new ImageResponse(
    <OgFrame topRight={`Latest review ${formatDate(checked, "long")}`}>
      <div style={{ display: "flex", alignItems: "center", flex: 1, paddingTop: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 418 }}>
          <div
            style={{
              display: "flex",
              fontSize: 66,
              fontWeight: 500,
              letterSpacing: "-0.05em",
              lineHeight: 1.03,
            }}
          >
            U.S. truck charging hubs
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 52,
              fontWeight: 500,
              fontSize: 36,
              letterSpacing: "-0.025em",
              color: OG_COLORS.hd,
            }}
          >{`${open.length} open in ${plural(states, "state")}`}</div>
          <div
            style={{ display: "flex", marginTop: 8, fontSize: 24, color: OG_COLORS.ink2 }}
          >{`${confirmed} confirmed  ·  ${open.length - confirmed} reported`}</div>
        </div>
        <svg width="620" height="388" viewBox={`0 0 ${USA_WIDTH} ${USA_HEIGHT}`}>
          <path d={stateShapes().join("")} fill="#273340" stroke="#536175" strokeWidth="1.35" />
          {open.map((hub) => {
            const point = hub.lng !== null && hub.lat !== null ? projectUsa(hub.lng, hub.lat) : null;
            return point ? (
              <circle
                key={hub.slug}
                cx={point[0]}
                cy={point[1]}
                r="8"
                fill={OG_COLORS.hd}
                stroke={OG_COLORS.panel}
                strokeWidth="2"
              />
            ) : null;
          })}
        </svg>
      </div>
    </OgFrame>,
    { ...OG_SIZE, fonts },
  );
}
