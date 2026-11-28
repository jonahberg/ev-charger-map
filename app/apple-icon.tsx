import { ImageResponse } from "next/og";

/**
 * The mark as PNGs, the same drawing as app/icon.svg and the header: a
 * framed square with the heavy-duty amber square inside, on the dark sheet.
 * Full bleed, so iOS and Android round or mask the corners themselves and
 * the mark stays inside the safe zone. 180 is the iOS home-screen icon; 192
 * and 512 are the sizes the web app manifest lists.
 */
const SIZES = [180, 192, 512] as const;

export function generateImageMetadata() {
  return SIZES.map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: "image/png",
  }));
}

export default async function AppleIcon({ id }: { id: Promise<string | number> }) {
  const size = Number(await id) || 180;
  const frame = Math.round(size * 0.5);
  const stroke = Math.max(2, Math.round(size * 0.035));
  const dot = Math.round(size * 0.17);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
        }}
      >
        <div
          style={{
            width: frame,
            height: frame,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: `${stroke}px solid #ededed`,
          }}
        >
          <div style={{ width: dot, height: dot, background: "#d98a0b" }} />
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
