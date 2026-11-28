import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";

const SIZE = 10;

/** A horizontal run of lamps, one per unit. Decorative: put the number beside it as text. */
export function LampBar({
  count,
  color,
  hollow = false,
  glow = false,
  className,
}: {
  count: number;
  /** A CSS color, usually a token such as "var(--hd)". */
  color: string;
  hollow?: boolean;
  glow?: boolean;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className={cx("block shrink-0", hollow ? "lamps-hollow" : "lamps", className)}
      style={
        {
          "--lamp": color,
          width: count * SIZE,
          height: SIZE,
          filter: glow ? `drop-shadow(0 0 5px ${color})` : undefined,
        } as CSSProperties
      }
    />
  );
}

/** A track of unlit lamps with the first `lit` of them on: a share of a whole. */
export function LampTrack({
  total,
  lit,
  color,
  glow,
}: {
  total: number;
  lit: number;
  color: string;
  glow?: boolean;
}) {
  return (
    <span
      aria-hidden
      className="lamps block max-w-full"
      style={{ "--lamp": "var(--lamp-off)", width: total * SIZE, height: SIZE } as CSSProperties}
    >
      <LampBar count={Math.min(lit, total)} color={color} glow={glow} />
    </span>
  );
}

/** One run of lamps in a stack or a grid. */
export interface LampSegment {
  count: number;
  color: string;
  hollow?: boolean;
  glow?: boolean;
}

function lamps(segments: LampSegment[]) {
  return segments.flatMap((segment, index) =>
    Array.from({ length: segment.count }, (_, lamp) => (
      <span
        key={`${index}-${lamp}`}
        className={cx("block shrink-0", segment.hollow ? "lamps-hollow" : "lamps")}
        style={
          {
            "--lamp": segment.color,
            width: SIZE,
            height: SIZE,
            filter: segment.glow ? `drop-shadow(0 0 4px ${segment.color})` : undefined,
          } as CSSProperties
        }
      />
    )),
  );
}

/**
 * A column of lamps filled from the bottom, `across` lamps wide, one lamp per
 * unit. Segments stack in order, so the first one sits at the bottom. Leave
 * `across` out and set the width with `className` to change it by breakpoint.
 */
export function LampStack({
  segments,
  across,
  className,
}: {
  segments: LampSegment[];
  across?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx("flex flex-wrap-reverse content-start", className)}
      style={across ? { width: across * SIZE } : undefined}
    >
      {lamps(segments)}
    </span>
  );
}

/**
 * Lamps that wrap like a line of text, left to right and top down, one per
 * unit: for exact counts too long for one row. Decorative, like the others.
 */
export function LampGrid({ segments, className }: { segments: LampSegment[]; className?: string }) {
  return (
    <span aria-hidden className={cx("flex flex-wrap", className)}>
      {lamps(segments)}
    </span>
  );
}

export type LampKind =
  | "hd"
  | "md"
  | "hd-planned"
  | "md-planned"
  | "ink"
  | "ink-planned"
  | "gray"
  | "off"
  | "dust";

const KIND: Record<LampKind, string> = {
  hd: "size-2.5 bg-hd",
  md: "size-2 bg-md",
  "hd-planned": "size-2.5 border-[1.5px] border-hd",
  "md-planned": "size-2 border-[1.5px] border-md",
  ink: "size-2.5 bg-ink",
  "ink-planned": "size-2.5 border-[1.5px] border-ink",
  gray: "size-2.5 bg-ink-3",
  off: "size-2.5 bg-lamp-off",
  dust: "size-1.5 bg-dust",
};

/** One lamp, for a legend, a tooltip line or beside a word in a table. */
export function Lamp({ kind, className }: { kind: LampKind; className?: string }) {
  return <span aria-hidden className={cx("inline-block shrink-0 rounded-full", KIND[kind], className)} />;
}

/**
 * The classes of a site's lamp on a map or a strip: amber for heavy-duty
 * (larger where a site offers megawatt charging), blue and smaller for
 * medium-duty, hollow when planned. Position it with left and top.
 */
export function siteLampClass({
  heavy,
  planned,
  megawatt = false,
}: {
  heavy: boolean;
  planned: boolean;
  megawatt?: boolean;
}): string {
  if (heavy) {
    return cx(
      "z-20 rounded-full",
      megawatt ? "size-3.5" : "size-2.5",
      planned
        ? "border-[1.5px] border-hd bg-panel"
        : "bg-hd shadow-[0_0_0_2px_var(--panel),0_0_18px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
    );
  }
  return cx(
    "z-10 rounded-full",
    planned ? "size-[7px] border border-md bg-panel" : "size-1.5 bg-md shadow-[0_0_0_1px_var(--panel)]",
  );
}
