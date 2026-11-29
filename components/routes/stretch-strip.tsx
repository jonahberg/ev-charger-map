import { Lamp } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { formatNumber, plural } from "@/lib/format";
import { placeLabels } from "@/lib/corridors/strip";
import { DRIVER_OPEN_TO, type Driver, type Leg, type StretchStop } from "@/lib/hubs/routes";

/** A label on the strip: a place, at its miles from the start of the stretch. */
export interface StripLabel {
  key: string;
  name: string;
  at: number;
  /** Higher is drawn first when labels collide. */
  priority: number;
}

interface StripHub {
  slug: string;
  label: string;
  city: string;
}

export interface StretchStripProps<H extends StripHub> {
  routeName: string;
  fromName: string;
  toName: string;
  length: number;
  /** Cities inside the stretch, and the towns at each end of the longest leg. */
  labels: StripLabel[];
  stops: StretchStop<H>[];
  longest: Leg<H>;
  longestMiles: number;
  usable: number;
  driver: Driver;
  /** One line of small print under the legend. */
  note: string;
}

/** Widths the labels are laid out for: a wide card, and a phone. */
const WIDE = 1000;
const NARROW = 300;
/** Approximate width of a label in the 13px `note` face. */
const labelWidth = (text: string) => text.length * 7 + 2;
const pct = (at: number, length: number) => `${length > 0 ? (at / length) * 100 : 0}%`;

function Labels({
  labels,
  length,
  width,
  className,
}: {
  labels: StripLabel[];
  length: number;
  width: number;
  className: string;
}) {
  const placed = placeLabels(
    labels.map((label) => ({
      at: length > 0 ? (label.at / length) * width : 0,
      size: labelWidth(label.name),
      priority: label.priority,
      item: label,
    })),
    { lanes: 1, gap: 14, min: 0, max: width },
  );
  return (
    <div aria-hidden className={className}>
      {placed.map(({ item, at }) => (
        <div key={item.key}>
          <span
            className="note absolute top-0 -translate-x-1/2 whitespace-nowrap text-ink-2"
            style={{ left: `${(at / width) * 100}%` }}
          >
            {item.name}
          </span>
          <span
            className="absolute top-[22px] h-[18px] w-px bg-line-strong"
            style={{ left: pct(item.at, length) }}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * The stretch drawn as one straight line from From to To, scaled by miles:
 * places along it, each hub at its mile (filled where the driver may use it,
 * hollow otherwise), and a dimension line over the longest stretch with no
 * usable hub.
 */
export function StretchStrip<H extends StripHub>(props: StretchStripProps<H>) {
  const { routeName, fromName, toName, length, labels, stops, longest, longestMiles, usable, driver, note } =
    props;
  // Other hubs under usable ones, so a usable hub at the same mile stays visible.
  const drawn = [...stops].sort((a, b) => Number(a.usable) - Number(b.usable));
  const openTo = DRIVER_OPEN_TO[driver];
  const summary = `${routeName} from ${fromName} to ${toName}, ${formatNumber(Math.round(length))} miles, with ${plural(usable, "hub")} open to ${openTo} and ${plural(stops.length - usable, "other hub")}. The longest stretch with none is ${formatNumber(longestMiles)} miles.`;

  return (
    <figure className="flex min-w-0 flex-col border border-line-strong bg-panel">
      <div className="px-6 pt-5 pb-3 sm:px-8">
        <div role="img" aria-label={summary} className="relative h-[124px]">
          <Labels labels={labels} length={length} width={WIDE} className="hidden sm:block" />
          <Labels labels={labels} length={length} width={NARROW} className="sm:hidden" />

          {/* The stretch, end to end. */}
          <span aria-hidden className="absolute top-[47px] right-0 left-0 h-0.5 bg-ink-3" />
          <span aria-hidden className="absolute top-[40px] left-0 h-4 w-0.5 -translate-x-1/2 bg-ink" />
          <span aria-hidden className="absolute top-[40px] right-0 h-4 w-0.5 translate-x-1/2 bg-ink" />

          {drawn.map((stop) => (
            <span
              key={stop.hub.slug}
              aria-hidden
              className={cx(
                "absolute top-12 -translate-x-1/2 -translate-y-1/2 rounded-full",
                stop.usable
                  ? "z-20 size-3 bg-hd shadow-[0_0_0_2px_var(--panel),0_0_16px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
                  : "z-10 size-2.5 border-[1.5px] border-hd bg-panel",
              )}
              style={{ left: pct(stop.at, length) }}
            />
          ))}

          {/* The longest stretch with no usable hub. */}
          <div
            aria-hidden
            className="absolute top-[72px] h-4"
            style={{ left: pct(longest.from, length), width: pct(longest.miles, length) }}
          >
            <span className="absolute top-0 left-0 h-4 w-px bg-ink" />
            <span className="absolute top-0 right-0 h-4 w-px bg-ink" />
            <span className="absolute inset-x-0 top-2 h-px bg-ink" />
            <span className="num absolute top-6 left-1/2 -translate-x-1/2 text-sm font-medium whitespace-nowrap">
              {formatNumber(longestMiles)} mi
            </span>
          </div>
        </div>
      </div>
      <figcaption className="note mt-auto flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-strong px-5 py-3 sm:px-8">
        <span className="flex items-center gap-2">
          <Lamp kind="hd" />
          Open to {openTo}
        </span>
        <span className="flex items-center gap-2">
          <Lamp kind="hd-planned" />
          Other hubs
        </span>
        <span className="text-ink-3 sm:ml-auto">{note}</span>
      </figcaption>
    </figure>
  );
}
