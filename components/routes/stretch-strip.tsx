import { cx } from "@/lib/cx";
import { formatNumber, plural } from "@/lib/format";
import { placeLabels } from "@/lib/corridors/strip";
import { DRIVER_OPEN_TO, stackMarkers, type Driver, type Leg, type StretchStop } from "@/lib/hubs/routes";
import type { HubStatus } from "@/lib/hubs/types";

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
  name: string;
  city: string;
  status: HubStatus;
}

/**
 * How a stop is drawn: filled when the driver may use it and it is open, a
 * large hollow ring when it counts but is not open yet (only with hubs being
 * built and announced counted), a small hollow ring otherwise.
 */
export type StopMark = "open" | "counted" | "other";

export function stopMark(stop: { usable: boolean; hub: { status: HubStatus } }): StopMark {
  if (!stop.usable) return "other";
  return stop.hub.status === "open" ? "open" : "counted";
}

const MARK: Record<StopMark, string> = {
  open: "z-20 size-3 bg-hd shadow-[0_0_0_2px_var(--panel),0_0_16px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
  counted:
    "z-20 size-3 border-2 border-hd bg-panel shadow-[0_0_0_2px_var(--panel),0_0_12px_1px_color-mix(in_oklab,var(--hd)_35%,transparent)]",
  other: "z-10 size-2.5 border-[1.5px] border-hd bg-panel",
};

const DOT: Record<StopMark, string> = {
  open: "size-2.5 bg-hd",
  counted: "size-3 border-2 border-hd",
  other: "size-2.5 border-[1.5px] border-hd",
};

/** A stop's dot on its own, for the legend and beside a name in a table. */
export function StopDot({ mark, className }: { mark: StopMark; className?: string }) {
  return <span aria-hidden className={cx("inline-block shrink-0 rounded-full", DOT[mark], className)} />;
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
  /** Hubs being built and announced count as usable. */
  planned: boolean;
  /** One line of small print under the legend. */
  note: string;
}

/**
 * Widths the drawing is laid out for, each shown at its own screen size: a
 * phone, a tablet, a laptop beside the sidebar and a wide screen. Each is
 * about the narrowest card that size of screen gives, so dots laid out for it
 * do not touch on a wider one.
 */
const LAYOUTS = [
  { width: 280, className: "sm:hidden" },
  { width: 500, className: "hidden sm:block lg:hidden" },
  { width: 650, className: "hidden lg:block xl:hidden" },
  { width: 900, className: "hidden xl:block" },
] as const;

/** The line's center, from the top of the drawing. */
const LINE = 48;
/** The space one dot takes, across and down. */
const PITCH = 14;
/** Approximate width of a label in the 13px `note` face. */
const labelWidth = (text: string) => text.length * 7 + 2;
const BRACKET_TEXT = "Longest stretch";
const BRACKET_TEXT_WIDTH = BRACKET_TEXT.length * 8;
const pct = (at: number, length: number) => `${length > 0 ? (at / length) * 100 : 0}%`;

function Labels({ labels, length, width }: { labels: StripLabel[]; length: number; width: number }) {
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
    <>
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
    </>
  );
}

function Drawing<H extends StripHub>({
  width,
  className,
  labels,
  stops,
  length,
  longest,
}: {
  width: number;
  className: string;
  labels: StripLabel[];
  stops: StretchStop<H>[];
  length: number;
  longest: Leg<H>;
}) {
  const lanes = stackMarkers(
    stops.map((stop) => ({ x: length > 0 ? (stop.at / length) * width : 0, usable: stop.usable })),
    { width, pitch: PITCH },
  );
  const deepest = Math.max(0, ...lanes);
  const bracketTop = LINE + 24 + deepest * PITCH;
  // The words under the bracket stay inside the strip, even when the stretch they name is at an end.
  const middle = length > 0 ? ((longest.from + longest.miles / 2) / length) * width : width / 2;
  const half = BRACKET_TEXT_WIDTH / 2;
  const textAt = Math.min(Math.max(middle, half), width - half);
  // Other hubs under usable ones, so a usable hub at the same mile stays visible.
  const drawn = stops
    .map((stop, index) => ({ stop, lane: lanes[index] }))
    .sort((a, b) => Number(a.stop.usable) - Number(b.stop.usable));

  return (
    <div aria-hidden className={cx("relative", className)} style={{ height: bracketTop + 44 }}>
      <Labels labels={labels} length={length} width={width} />

      {/* The stretch, end to end. */}
      <span className="absolute top-[47px] right-0 left-0 h-0.5 bg-ink-3" />
      <span className="absolute top-[41px] left-0 h-3.5 w-0.5 -translate-x-1/2 bg-ink" />
      <span className="absolute top-[41px] right-0 h-3.5 w-0.5 translate-x-1/2 bg-ink" />

      {drawn.map(({ stop, lane }) => (
        <span
          key={stop.hub.slug}
          className={cx("absolute -translate-x-1/2 -translate-y-1/2 rounded-full", MARK[stopMark(stop)])}
          style={{ left: pct(stop.at, length), top: LINE + lane * PITCH }}
        />
      ))}

      {/* The longest stretch with no usable hub, named in words: the figure above gives its miles. */}
      <div
        className="absolute h-4"
        style={{ top: bracketTop, left: pct(longest.from, length), width: pct(longest.miles, length) }}
      >
        <span className="absolute top-0 left-0 h-4 w-px bg-ink" />
        <span className="absolute top-0 right-0 h-4 w-px bg-ink" />
        <span className="absolute inset-x-0 top-2 h-px bg-ink" />
      </div>
      <span
        className="absolute -translate-x-1/2 text-sm font-medium whitespace-nowrap"
        style={{ top: bracketTop + 22, left: `${(textAt / width) * 100}%` }}
      >
        {BRACKET_TEXT}
      </span>
    </div>
  );
}

/**
 * The stretch drawn as one straight line from From to To, scaled by miles:
 * places along it, each hub at its mile (filled where the driver may use it,
 * a large ring where it counts but is not open yet, a small ring otherwise,
 * stacked under the line where hubs crowd), and a bracket under the longest
 * stretch with no usable hub.
 */
export function StretchStrip<H extends StripHub>(props: StretchStripProps<H>) {
  const {
    routeName,
    fromName,
    toName,
    length,
    labels,
    stops,
    longest,
    longestMiles,
    usable,
    driver,
    planned,
    note,
  } = props;
  const openTo = DRIVER_OPEN_TO[driver];
  const counted = stops.filter((stop) => stopMark(stop) === "counted").length;
  const open = usable - counted;
  const hubs = planned
    ? `${plural(open, "hub")} open to ${openTo}, ${plural(counted, "hub")} being built or announced for ${openTo}, counted as if open,`
    : `${plural(usable, "hub")} open to ${openTo}`;
  const summary = `${routeName} from ${fromName} to ${toName}, ${formatNumber(Math.round(length))} miles, with ${hubs} and ${plural(stops.length - usable, "other hub")}. The longest stretch with none is ${formatNumber(longestMiles)} miles.`;

  return (
    <figure className="flex min-w-0 flex-col border border-line-strong bg-panel">
      <div role="img" aria-label={summary} className="px-6 pt-5 pb-1 sm:px-8">
        {LAYOUTS.map((layout) => (
          <Drawing
            key={layout.width}
            width={layout.width}
            className={layout.className}
            labels={labels}
            stops={stops}
            length={length}
            longest={longest}
          />
        ))}
      </div>
      <figcaption className="note mt-auto flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-strong px-5 py-3 sm:px-8">
        <span className="flex items-center gap-2">
          <StopDot mark="open" />
          Open to {openTo}
        </span>
        {planned ? (
          <span className="flex items-center gap-2">
            <StopDot mark="counted" />
            Not open yet
          </span>
        ) : null}
        <span className="flex items-center gap-2">
          <StopDot mark="other" />
          Other hubs
        </span>
        <span className="text-ink-3 sm:ml-auto">{note}</span>
      </figcaption>
    </figure>
  );
}
