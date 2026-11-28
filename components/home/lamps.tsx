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

/**
 * A column of lamps filled from the bottom, `across` lamps wide, one lamp per
 * unit. Segments stack in order, so the first one sits at the bottom.
 */
export function LampStack({
  segments,
  across,
}: {
  segments: { count: number; color: string }[];
  across: number;
}) {
  return (
    <span aria-hidden className="flex flex-wrap-reverse content-start" style={{ width: across * SIZE }}>
      {segments.flatMap((segment, index) =>
        Array.from({ length: segment.count }, (_, lamp) => (
          <span
            key={`${index}-${lamp}`}
            className="lamps block"
            style={{ "--lamp": segment.color, width: SIZE, height: SIZE } as CSSProperties}
          />
        )),
      )}
    </span>
  );
}
