import { cx } from "@/lib/cx";
import type { VehicleClass } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import type { LocatorMap } from "@/lib/geo/locator-map";

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/** Length of the label's leader line, in pixels. */
const LEADER = 34;

/**
 * Figure: the site's state on its own projection, the site with a leader
 * label, and the other truck sites in the frame as smaller square marks.
 */
export function LocatorFigure({
  map,
  number,
  asOf,
  siteClass,
  siteName,
}: {
  map: LocatorMap;
  number: number;
  asOf: string;
  siteClass: VehicleClass;
  siteName: string;
}) {
  const { width, height } = map;
  const hasHeavy = map.marks.some((mark) => mark.vehicleClass === "HD");
  const hasMedium = map.marks.some((mark) => mark.vehicleClass === "MD");
  const hasPlanned = map.marks.some((mark) => mark.planned);
  // Put the label on whichever side of the site has more room.
  const labelLeft = map.site.x > width * 0.62;
  const labelUp = map.site.y > height * 0.3;

  return (
    <figure className="border border-line-strong">
      <div className="sheet relative overflow-hidden">
        <figcaption className="note flex items-start justify-between gap-4 px-4 pt-3.5 text-ink-3">
          <span>
            Fig. {number} / {map.stateName}
          </span>
          <span className="num shrink-0">As of {asOf}</span>
        </figcaption>

        <div
          className="relative mx-auto mt-1 w-full"
          style={{ aspectRatio: `${width} / ${height}` }}
          role="img"
          aria-label={`Map of ${map.stateName} showing where ${siteName} is${
            map.marks.length ? `, with ${formatNumber(map.marks.length)} other truck sites nearby` : ""
          }.`}
        >
          <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full" aria-hidden>
            <path
              d={map.others}
              className="fill-land stroke-line-strong"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
            <path
              d={map.state}
              className="fill-line stroke-ink-3"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </svg>

          {map.marks.map((mark) => (
            <span
              key={mark.id}
              aria-hidden
              className={cx(
                "absolute block -translate-x-1/2 -translate-y-1/2",
                mark.vehicleClass === "HD"
                  ? cx(
                      "z-20",
                      mark.megawatt ? "size-3.5" : "size-2.5",
                      mark.planned
                        ? "border-[1.5px] border-hd bg-paper"
                        : "bg-hd shadow-[0_0_0_2px_var(--paper),0_0_18px_2px_color-mix(in_oklab,var(--hd)_40%,transparent)]",
                    )
                  : cx(
                      "z-10 size-[5px]",
                      mark.planned ? "border border-md bg-paper" : "bg-md shadow-[0_0_0_1px_var(--paper)]",
                    ),
              )}
              style={{ left: percent(mark.x, width), top: percent(mark.y, height) }}
            />
          ))}

          {map.site.inside ? (
            <span
              aria-hidden
              className="absolute z-30"
              style={{ left: percent(map.site.x, width), top: percent(map.site.y, height) }}
            >
              <span className="absolute -top-3 -left-3 size-6 border border-ink" />
              <span
                className={cx(
                  "absolute -top-1.5 -left-1.5 size-3",
                  siteClass === "HD" ? "bg-hd" : siteClass === "MD" ? "bg-md" : "bg-ink",
                )}
              />
              <svg className="absolute top-0 left-0 overflow-visible" width="1" height="1">
                <line
                  x1={labelLeft ? -12 : 12}
                  y1={labelUp ? -12 : 12}
                  x2={labelLeft ? -LEADER : LEADER}
                  y2={labelUp ? -LEADER : LEADER}
                  className="stroke-ink"
                  strokeWidth={1}
                />
              </svg>
              <span
                className="note absolute bg-ink px-1.5 py-1 whitespace-nowrap text-paper"
                style={{
                  [labelLeft ? "right" : "left"]: LEADER,
                  [labelUp ? "bottom" : "top"]: LEADER - 2,
                }}
              >
                This site
              </span>
            </span>
          ) : null}

          {map.scale.length > 0 ? (
            <div
              aria-hidden
              className="note absolute right-4 bottom-2 text-ink-3"
              style={{ width: percent(map.scale.length, width) }}
            >
              <div className="flex items-center">
                <span className="h-2 w-px bg-ink-3" />
                <span className="h-px flex-1 bg-ink-3" />
                <span className="h-2 w-px bg-ink-3" />
              </div>
              <div className="num mt-1.5 text-center">{formatNumber(map.scale.miles)} mi</div>
            </div>
          ) : null}
        </div>

        <ul className="note flex flex-wrap gap-x-5 gap-y-1.5 px-4 pt-2 pb-3.5 text-ink-2">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 border border-ink" /> This site
          </li>
          {hasHeavy ? (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 bg-hd" /> Heavy-duty
            </li>
          ) : null}
          {hasMedium ? (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-[5px] bg-md" /> Medium-duty
            </li>
          ) : null}
          {hasPlanned ? (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 border-[1.5px] border-ink-2" /> Planned
            </li>
          ) : null}
          {!hasHeavy && !hasMedium ? <li>No other truck sites in this frame</li> : null}
        </ul>
      </div>
    </figure>
  );
}
