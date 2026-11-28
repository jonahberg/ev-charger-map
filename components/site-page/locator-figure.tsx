import { CardTitle } from "@/components/page";
import { Lamp, siteLampClass } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import type { VehicleClass } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import type { LocatorMap } from "@/lib/geo/locator-map";

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/** Length of the label's leader line, in pixels. */
const LEADER = 34;

/**
 * The site's state on its own projection, the site ringed with a leader
 * label, and the other truck sites in the frame as lamps, as on every map.
 */
export function LocatorFigure({
  map,
  siteClass,
  siteName,
}: {
  map: LocatorMap;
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
    <figure className="flex min-w-0 flex-col border border-line-strong bg-panel">
      <CardTitle
        className="p-5 pb-3"
        title={`Where it is in ${map.stateName}`}
        description={
          map.marks.length
            ? `With the ${formatNumber(map.marks.length)} other truck ${map.marks.length === 1 ? "site" : "sites"} in the frame.`
            : "No other truck site is in the frame."
        }
      />

      <div className="relative overflow-hidden px-3 pb-2 sm:px-5">
        <div
          className="relative mx-auto w-full"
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
                siteLampClass({
                  heavy: mark.vehicleClass === "HD",
                  planned: mark.planned,
                  megawatt: mark.megawatt,
                }),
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
              <span className="absolute -top-3 -left-3 size-6 rounded-full border border-ink" />
              <span
                className={cx(
                  "absolute -top-1.5 -left-1.5 size-3 rounded-full",
                  siteClass === "HD" ? "bg-hd" : siteClass === "MD" ? "bg-md" : "bg-ink",
                )}
              />
              <svg className="absolute top-0 left-0 overflow-visible" width="1" height="1">
                <line
                  x1={labelLeft ? -10 : 10}
                  y1={labelUp ? -10 : 10}
                  x2={labelLeft ? -LEADER : LEADER}
                  y2={labelUp ? -LEADER : LEADER}
                  className="stroke-ink"
                  strokeWidth={1}
                />
              </svg>
              <span
                className="absolute bg-ink px-1.5 py-1 text-xs font-medium whitespace-nowrap text-paper"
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
              className="note absolute right-4 bottom-2"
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
      </div>

      <figcaption className="mt-auto border-t border-line-strong px-5 py-3.5">
        <ul className="note flex flex-wrap gap-x-5 gap-y-1.5">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full border border-ink" /> This site
          </li>
          {hasHeavy ? (
            <li className="flex items-center gap-2">
              <Lamp kind="hd" /> Heavy-duty
            </li>
          ) : null}
          {hasMedium ? (
            <li className="flex items-center gap-2">
              <Lamp kind="md" /> Medium-duty
            </li>
          ) : null}
          {hasPlanned ? (
            <li className="flex items-center gap-2">
              <Lamp kind="ink-planned" /> Planned
            </li>
          ) : null}
        </ul>
      </figcaption>
    </figure>
  );
}
