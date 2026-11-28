import { formatShare } from "@/lib/data/overview";
import type { ClassCounts } from "@/lib/data/stats";
import { formatNumber } from "@/lib/format";
import { cx } from "@/lib/cx";
import { Badge, Dimension } from "./figure";
import { tip } from "./tip";

const pct = (part: number, whole: number) => `${whole > 0 ? (part / whole) * 100 : 0}%`;

/** The numbers each block of the bar carries, in the order the bar draws them. */
export const CLASS_ORDER = [
  { key: "HD", n: 1, label: "Heavy-duty", fill: "bg-hd" },
  { key: "MD", n: 2, label: "Medium-duty", fill: "bg-md" },
  { key: "LD", n: 3, label: "Light-duty only", fill: "bg-ink-3 text-paper" },
  { key: "none", n: 4, label: "Not reported", fill: "bg-line-strong text-ink" },
] as const;

/**
 * Figure: every open public fast-charging site as one bar split by the
 * record's vehicle class, drawn to scale, with the two truck slices enlarged
 * underneath so they can be read at all.
 */
export function ClassBar({ counts }: { counts: ClassCounts }) {
  const trucks = counts.HD + counts.MD;
  const describe = (key: "HD" | "MD" | "LD" | "none", label: string) =>
    tip({
      title: label,
      lines: [
        { value: formatNumber(counts[key]), label: "open sites" },
        { value: formatShare(counts[key], counts.total), label: "of all open fast-charging sites" },
      ],
    });

  return (
    <div>
      <Dimension side="above" label={`${formatNumber(counts.total)} open sites`} />
      {/* Badges over the two large blocks; the truck blocks get theirs on the enlargement. */}
      <div aria-hidden className="relative mt-4 h-[1.125rem]">
        {(["LD", "none"] as const).map((key) => {
          const before = CLASS_ORDER.slice(
            0,
            CLASS_ORDER.findIndex((item) => item.key === key),
          ).reduce((sum, item) => sum + counts[item.key], 0);
          const item = CLASS_ORDER.find((entry) => entry.key === key)!;
          if (counts[key] === 0) return null;
          return (
            <span
              key={key}
              className="absolute top-0"
              style={{ left: `calc(${pct(before, counts.total)} + 2px)` }}
            >
              <Badge n={item.n} />
            </span>
          );
        })}
      </div>

      <div className="mt-2 flex h-7 gap-0.5" aria-hidden>
        {trucks > 0 ? (
          <div
            className="flex h-full min-w-px"
            style={{ flexGrow: trucks, flexBasis: 0 }}
            data-tip={tip({
              title: "Marked for trucks",
              lines: [
                { value: formatNumber(counts.HD), label: "heavy-duty", kind: "hd" },
                { value: formatNumber(counts.MD), label: "medium-duty", kind: "md" },
                { value: formatShare(trucks, counts.total), label: "of all open fast-charging sites" },
              ],
            })}
          >
            <div className="h-full bg-hd" style={{ width: pct(counts.HD, trucks) }} />
            <div className="h-full flex-1 bg-md" />
          </div>
        ) : null}
        {(["LD", "none"] as const).map((key) => {
          const item = CLASS_ORDER.find((entry) => entry.key === key)!;
          if (counts[key] === 0) return null;
          return (
            <div
              key={key}
              className={cx("note flex h-full min-w-0 items-center px-2", item.fill)}
              style={{ flexGrow: counts[key], flexBasis: 0 }}
              data-tip={describe(key, item.label)}
            >
              {counts[key] / counts.total >= 0.08 ? (
                <span className="num font-medium">{formatShare(counts[key], counts.total)}</span>
              ) : null}
            </div>
          );
        })}
      </div>

      {trucks > 0 ? (
        <>
          {/* The enlargement: hairlines from the truck slices out to the full width. */}
          <svg
            aria-hidden
            className="block h-20 w-full overflow-visible sm:h-28"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polygon
              points={`0,0 ${(trucks / counts.total) * 100},0 100,100 0,100`}
              className="fill-ink/[0.04]"
            />
            <line x1="0" y1="0" x2="0" y2="100" vectorEffect="non-scaling-stroke" className="stroke-ink-3" />
            <line
              x1={(trucks / counts.total) * 100}
              y1="0"
              x2="100"
              y2="100"
              vectorEffect="non-scaling-stroke"
              className="stroke-ink-3"
            />
          </svg>

          <div className="flex h-7 gap-0.5" aria-hidden>
            {counts.HD > 0 ? (
              <div
                className="h-full bg-hd"
                style={{ flexGrow: counts.HD, flexBasis: 0 }}
                data-tip={describe("HD", "Heavy-duty")}
              />
            ) : null}
            {counts.MD > 0 ? (
              <div
                className="h-full bg-md"
                style={{ flexGrow: counts.MD, flexBasis: 0 }}
                data-tip={describe("MD", "Medium-duty")}
              />
            ) : null}
          </div>

          <div aria-hidden className="mt-3 flex items-start justify-between gap-4">
            <div className="flex items-center gap-2">
              <Badge n={1} />
              <span className="note text-ink-2">Heavy-duty</span>
              <span className="num text-lg leading-none font-medium">{formatNumber(counts.HD)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="num text-lg leading-none font-medium">{formatNumber(counts.MD)}</span>
              <span className="note text-ink-2">Medium-duty</span>
              <Badge n={2} />
            </div>
          </div>

          <Dimension
            className="mt-5"
            label={`${formatNumber(trucks)} marked for trucks, ${formatShare(trucks, counts.total)} of ${formatNumber(counts.total)}`}
          />
        </>
      ) : null}
    </div>
  );
}
