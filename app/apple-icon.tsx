import { ImageResponse } from "next/og";

/**
 * The mark as PNGs: sign green with an amber dot, full bleed so iOS and
 * Android can round or mask the corners themselves. 180 is the home-screen
 * icon on iOS; 192 and 512 are the sizes the web app manifest lists.
 * Same drawing as app/icon.svg.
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
  const dot = Math.round(size * 0.36);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a6b4b",
        }}
      >
        <div style={{ width: dot, height: dot, borderRadius: dot, background: "#ffc233" }} />
      </div>
    ),
    { width: size, height: size },
  );
}
