import { ImageResponse } from "next/og";

/** Leave space around the masthead mark for iOS and Android masks. */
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
  const edge = Math.round(size * 0.68);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0c1015",
      }}
    >
      <svg width={edge} height={edge} viewBox="0 0 32 32">
        <path fill="#ffb438" d="M9 3h20l-3 6H13l-7 14H0zM12 13h9l-2 4h12l-3 6H16l-3 6H5z" />
      </svg>
    </div>,
    { width: size, height: size },
  );
}
