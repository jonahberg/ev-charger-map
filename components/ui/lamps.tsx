import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";

const SIZE = 10;

/** One run of lamps in a grid. */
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
  "hd" | "md" | "hd-planned" | "md-planned" | "ink" | "ink-planned" | "gray" | "off" | "dust";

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
