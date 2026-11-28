import { cx } from "@/lib/cx";

/**
 * One square per fast port at a site: megawatt (MCS) ports as larger ink
 * squares, every other fast port as a small gray one. Hollow when the site is
 * planned, so its ports are not yet built.
 */
export function PortStrip({ mcs, other, planned }: { mcs: number; other: number; planned: boolean }) {
  return (
    <div aria-hidden className="flex flex-wrap items-center gap-1">
      {Array.from({ length: mcs }, (_, index) => (
        <span
          key={`m${index}`}
          className={cx("size-3 shrink-0", planned ? "border-[1.5px] border-ink" : "bg-ink")}
        />
      ))}
      {Array.from({ length: other }, (_, index) => (
        <span
          key={`o${index}`}
          className={cx(
            "size-1.5 shrink-0",
            planned ? "border border-ink-3" : "bg-ink-3",
            index === 0 && mcs > 0 && "ml-1.5",
          )}
        />
      ))}
    </div>
  );
}
