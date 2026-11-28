import Link from "next/link";
import { Badge, Figure, Legend } from "@/components/charts/figure";
import { tip } from "@/components/charts/tip";
import { TooltipLayer } from "@/components/charts/tooltip-layer";
import { siteLampClass } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import type { MapMark, StateDetail } from "../data";

function markLabel(mark: MapMark): string {
  const kind = mark.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty";
  return `${mark.name}, ${mark.place}. ${kind}, ${mark.planned ? "planned" : "open"}, up to ${formatPower(mark.maxKw)}, ${plural(mark.ports, "fast port")}.`;
}

/**
 * The state drawn by its public fast chargers, with the sites federal records
 * mark for trucks lit on top as lamps, the same marks as every other map.
 */
export function StateMap({ detail }: { detail: StateDetail }) {
  const { map, marks, row } = detail;
  if (!map) return null;
  const truckOpen = marks.filter((mark) => !mark.planned).length;

  return (
    <TooltipLayer className="flex">
      <Figure
        className="w-full"
        title={`Public fast charging in ${row.name}`}
        description={
          row.hd + row.md > 0
            ? `Every open public fast-charging site as a gray dot, with the ${plural(row.hd + row.md, "open site")} marked for trucks lit on top.`
            : "Every open public fast-charging site as a gray dot. None is marked for trucks."
        }
        bodyClassName="flex items-center px-3 sm:px-5"
        legend={
          <Legend
            items={[
              { kind: "hd", label: "Heavy-duty" },
              { kind: "md", label: "Medium-duty" },
              ...(marks.some((mark) => mark.planned)
                ? [{ kind: "hd-planned" as const, label: "Planned" }]
                : []),
              { kind: "dust", label: "Any other fast charger" },
            ]}
          />
        }
      >
        <div
          className="relative mx-auto w-full"
          style={{ aspectRatio: `${map.width} / ${map.height}`, maxWidth: map.width }}
          role="group"
          aria-label={`Map of ${row.name}: ${plural(row.open, "open public fast-charging site")}, ${formatNumber(truckOpen)} of them marked for trucks`}
        >
          <svg
            aria-hidden
            viewBox={`0 0 ${map.width} ${map.height}`}
            className="absolute inset-0 size-full overflow-hidden"
          >
            <path d={map.around} className="fill-none stroke-line-strong" strokeWidth={0.75} />
            <path d={map.land} className="fill-land stroke-line-strong" strokeWidth={1} />
            <path d={map.borders} className="fill-none stroke-line-strong" strokeWidth={0.6} />
            <path
              d={map.dust}
              className="fill-none stroke-dust"
              strokeWidth={2.25}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {marks.map((mark) => (
            <Link
              key={mark.id}
              href={`/sites/${mark.id}`}
              aria-label={markLabel(mark)}
              data-tip={tip({
                title: mark.name,
                lines: [
                  {
                    value: mark.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty",
                    label: mark.planned ? "planned" : "open",
                    kind:
                      mark.vehicleClass === "HD"
                        ? mark.planned
                          ? "hd-planned"
                          : "hd"
                        : mark.planned
                          ? "md-planned"
                          : "md",
                  },
                  { value: formatPower(mark.maxKw), label: "top power" },
                  { value: formatNumber(mark.ports), label: mark.ports === 1 ? "fast port" : "fast ports" },
                ],
                note: mark.place,
              })}
              className={cx(
                "absolute block -translate-x-1/2 -translate-y-1/2 transition-[scale] duration-200 hover:scale-150 focus-visible:scale-150 motion-reduce:transition-none",
                siteLampClass({
                  heavy: mark.vehicleClass === "HD",
                  planned: mark.planned,
                  megawatt: mark.megawatt,
                }),
              )}
              style={{ left: `${mark.x}%`, top: `${mark.y}%` }}
            />
          ))}

          {marks
            .filter((mark) => mark.badge)
            .map((mark) => (
              <span
                key={`badge-${mark.id}`}
                aria-hidden
                className="pointer-events-none absolute z-30"
                style={{ left: `${mark.x}%`, top: `${mark.y}%` }}
              >
                <span className="absolute bottom-1.5 left-1.5 h-px w-6 origin-bottom-left -rotate-45 bg-ink-2" />
                <Badge n={mark.badge!} className="absolute bottom-[1.3rem] left-[1.3rem]" />
              </span>
            ))}

          {map.scale ? (
            <div
              aria-hidden
              className="note absolute right-0 bottom-0"
              style={{ width: `${(map.scale.units / map.width) * 100}%` }}
            >
              <div className="flex items-center">
                <span className="h-2 w-px bg-ink-3" />
                <span className="h-px flex-1 bg-ink-3" />
                <span className="h-2 w-px bg-ink-3" />
              </div>
              <div className="mt-1.5 text-center">{formatNumber(map.scale.miles)} mi</div>
            </div>
          ) : null}
        </div>
      </Figure>
    </TooltipLayer>
  );
}
