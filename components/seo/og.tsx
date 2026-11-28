import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";

/*
 * Shared drawing for Open Graph images. Satori cannot read CSS custom
 * properties, so OG_COLORS repeats the dark tokens from app/globals.css; keep
 * them in step. Fonts are Geist and Geist Mono (SIL Open Font License),
 * committed in ./fonts and read once per server.
 */

export const OG_SIZE = { width: 1200, height: 630 };

export const OG_COLORS = {
  paper: "#0a0a0a",
  panel: "#111111",
  ink: "#ededed",
  ink2: "#a1a1a1",
  ink3: "#7c7c7c",
  line: "#242424",
  lineStrong: "#3d3d3d",
  hd: "#d98a0b",
  md: "#4c8dff",
  dust: "#8f8f8f",
  grid: "rgba(255, 255, 255, 0.035)",
} as const;

const fontFile = (name: string) => readFile(join(process.cwd(), "components", "seo", "fonts", name));

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500; style: "normal" }[]> | undefined;

export function ogFonts() {
  fonts ??= Promise.all([
    fontFile("geist-400.ttf"),
    fontFile("geist-500.ttf"),
    fontFile("geist-mono-500.ttf"),
  ]).then(([regular, medium, mono]) => [
    { name: "Geist", data: regular, weight: 400, style: "normal" },
    { name: "Geist", data: medium, weight: 500, style: "normal" },
    { name: "Geist Mono", data: mono, weight: 500, style: "normal" },
  ]);
  return fonts;
}

/** Monospaced uppercase lettering, as the `note` utility. */
export function OgNote({ children, color = OG_COLORS.ink3 }: { children: ReactNode; color?: string }) {
  return (
    <div
      style={{
        display: "flex",
        fontFamily: "Geist Mono",
        fontWeight: 500,
        fontSize: 19,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color,
      }}
    >
      {children}
    </div>
  );
}

/** The near-black frame every card is drawn in, with the brand at the top left. */
export function OgFrame({ topRight, children }: { topRight: string; children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: OG_COLORS.paper,
        padding: 36,
        fontFamily: "Geist",
        color: OG_COLORS.ink,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          border: `1px solid ${OG_COLORS.lineStrong}`,
          backgroundColor: OG_COLORS.panel,
          backgroundImage: `linear-gradient(${OG_COLORS.grid} 1px, transparent 1px), linear-gradient(90deg, ${OG_COLORS.grid} 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
          padding: "32px 44px 40px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 500 }}>
            <div
              style={{
                width: 30,
                height: 30,
                border: `1.5px solid ${OG_COLORS.ink}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ width: 12, height: 12, background: OG_COLORS.hd }} />
            </div>
            {SITE.name}
          </div>
          <OgNote>{topRight}</OgNote>
        </div>
        {children}
      </div>
    </div>
  );
}

/** One labelled figure in a card's bottom row. */
export function OgFact({ label, value, mark }: { label: string; value: string; mark?: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        borderTop: `1px solid ${OG_COLORS.lineStrong}`,
        paddingTop: 16,
        marginRight: 28,
      }}
    >
      <OgNote>{label}</OgNote>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          marginTop: 12,
          fontSize: 46,
          fontWeight: 500,
          letterSpacing: "-0.03em",
        }}
      >
        {mark}
        {value}
      </div>
    </div>
  );
}

/** A square class mark at card scale. */
export function OgMark({
  vehicleClass,
  planned,
}: {
  vehicleClass: "HD" | "MD" | "LD" | null;
  planned?: boolean;
}) {
  const color = vehicleClass === "HD" ? OG_COLORS.hd : vehicleClass === "MD" ? OG_COLORS.md : OG_COLORS.dust;
  const size = vehicleClass === "HD" ? 26 : vehicleClass === "MD" ? 18 : 12;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: vehicleClass === "HD" || vehicleClass === "MD" ? 0 : size,
        background: planned ? "transparent" : color,
        border: planned ? `3px solid ${color}` : "none",
        boxShadow: vehicleClass === "HD" && !planned ? `0 0 28px 4px rgba(217, 138, 11, 0.45)` : "none",
      }}
    />
  );
}
