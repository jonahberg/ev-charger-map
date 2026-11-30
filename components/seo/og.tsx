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
  panel: "#050505",
  ink: "#f4f1ea",
  ink2: "#b9b6ae",
  ink3: "#8e8b84",
  line: "#222222",
  lineStrong: "#353535",
  hd: "#ffb000",
  md: "#5aa2ff",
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

/** A quiet label in plain sentence case, as the `note` utility. */
export function OgNote({ children, color = OG_COLORS.ink2 }: { children: ReactNode; color?: string }) {
  return (
    <div
      style={{
        display: "flex",
        fontFamily: "Geist",
        fontWeight: 400,
        fontSize: 22,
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
