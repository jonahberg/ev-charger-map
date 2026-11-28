"use client";

import Link from "next/link";
import { useState } from "react";
import { CardTitle } from "@/components/page";
import { Lamp, siteLampClass } from "@/components/ui/lamps";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { USA_HEIGHT, USA_UNITS_PER_MILE, USA_WIDTH } from "@/lib/geo/size";
import { TipBox, useMarkTip } from "./mark-tip";

type Phase = 1 | 2 | 3 | 4;

export interface CorridorMapMark {
  id: number;
  x: number;
  y: number;
  name: string;
  place: string;
  vehicleClass: "HD" | "MD";
  planned: boolean;
  megawatt: boolean;
  maxKw: number;
  ports: number;
  phase: Phase | null;
}

export interface CorridorMapPhase {
  phase: Phase;
  years: string;
  outcome: string;
  strategyMiles: number;
  strategyShare: number;
  miles: number;
  newMiles: number;
  heavyOpen: number;
  truckOpen: number;
  heavyPlanned: number;
  hubAreas: { name: string; reached: boolean }[];
  sharedHubFile: Phase[];
}

const PHASES: Phase[] = [1, 2, 3, 4];

/** Grays from ink to ink-3, earliest strongest; Phases 3 and 4 differ by line weight. */
const PHASE_COLOR: Record<Phase, string> = { 1: "bg-ink", 2: "bg-ink-2", 3: "bg-ink-3", 4: "bg-ink-3" };
const PHASE_LEGEND_HEIGHT: Record<Phase, string> = {
  1: "h-[3px]",
  2: "h-[2.5px]",
  3: "h-[2px]",
  4: "h-[1.5px]",
};
/** Phases 1 and 2 share one federal hub file. */
const HUB_LAYER: Record<Phase, string> = { 1: "hubs-1", 2: "hubs-1", 3: "hubs-3", 4: "hubs-4" };

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/** "2024–2027" -> "2024 to 2027". */
const span = (years: string) => years.replace("–", " to ");

/** What the figure says about the chosen phase, every number computed from the data. */
function PhaseNotes({
  stat,
  national,
  threshold,
}: {
  stat: CorridorMapPhase;
  national: number;
  threshold: number;
}) {
  const reached = stat.hubAreas.filter((area) => area.reached).length;
  const shared = stat.sharedHubFile.length > 1;
  return (
    <div aria-live="polite" className="flex flex-1 flex-col">
      <CardTitle title={stat.outcome} description={`Phase ${stat.phase}, ${span(stat.years)}`} />
      <p className="mt-4 text-[1.0625rem] leading-snug">
        {formatNumber(stat.heavyOpen)} of the {formatNumber(national)} open sites that federal records mark
        for heavy-duty trucks sit within {threshold} miles of the Phase {stat.phase} corridors.
      </p>
      <p className="mt-3 text-ink-2">
        {formatNumber(stat.truckOpen)} open sites there take a medium-duty truck or larger, and{" "}
        {plural(stat.heavyPlanned, "more heavy-duty site is", "more heavy-duty sites are")} planned. The
        corridors run {formatNumber(stat.miles)} miles in the federal map file; the strategy&rsquo;s Table 1
        gives about {formatNumber(stat.strategyMiles)} ({stat.strategyShare}% of the freight network).
      </p>
      <p className="mt-3 text-ink-2">
        {stat.phase === 4
          ? `The Phase 4 hub map is ${plural(stat.hubAreas.length, "area")}, the contiguous states drawn as one, so a count of hubs says little here; ${formatNumber(reached)} of them ${reached === 1 ? "holds" : "hold"} an open heavy-duty site.`
          : `${formatNumber(reached)} of the ${formatNumber(stat.hubAreas.length)} hub areas drawn for ${
              shared ? `Phases ${stat.sharedHubFile.join(" and ")}` : `Phase ${stat.phase}`
            } ${reached === 1 ? "holds" : "hold"} at least one open heavy-duty site.`}
      </p>
      {stat.hubAreas.length > 0 ? (
        <div className="mt-auto pt-6">
          <h3 className="font-semibold">
            Hub areas{shared ? `, Phases ${stat.sharedHubFile.join(" and ")}` : `, Phase ${stat.phase}`}
          </h3>
          <p className="note mt-0.5">
            Named by the two largest places inside. A lit lamp holds an open heavy-duty site.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {stat.hubAreas.map((area) => (
              <li key={area.name} className="flex items-center gap-2">
                <Lamp kind={area.reached ? "hd" : "off"} className="size-2" />
                <span className={area.reached ? "text-ink" : "text-ink-2"}>{area.name}</span>
                <span className="sr-only">{area.reached ? ", has one" : ", none"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The federal zero-emission freight corridors, phase by phase, with the sites
 * federal records mark for trucks lit on top. Sites within the threshold of
 * the chosen phase's corridors are drawn full strength.
 */
export function CorridorMap({
  marks,
  ports,
  phases,
  asOf,
  national,
  threshold,
}: {
  marks: CorridorMapMark[];
  ports: { name: string; city: string; state: string; x: number; y: number }[];
  phases: CorridorMapPhase[];
  asOf: string;
  national: number;
  threshold: number;
}) {
  const [phase, setPhase] = useState<Phase>(1);
  const { ref, tip, handlers } = useMarkTip();
  const stat = phases.find((entry) => entry.phase === phase)!;
  const tipMark = tip && tip.index < marks.length ? marks[tip.index] : null;
  const tipPort = tip && tip.index >= marks.length ? ports[tip.index - marks.length] : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <figure className="flex min-w-0 flex-col border border-line-strong bg-panel">
        <CardTitle
          className="border-b border-line-strong p-5"
          title="Zero-emission freight corridors and truck charging"
          description={`Each phase adds corridors to the ones before it. Sites as of ${asOf}.`}
          actions={
            <SegmentedControl
              aria-label="Corridor phase"
              value={String(phase)}
              onValueChange={(next) => {
                if (next) setPhase(Number(next) as Phase);
              }}
            >
              {phases.map((entry) => (
                <SegmentedItem key={entry.phase} value={String(entry.phase)}>
                  Phase {entry.phase}
                </SegmentedItem>
              ))}
            </SegmentedControl>
          }
        />

        <div ref={ref} className="relative flex flex-1 items-center px-3 py-2 sm:px-5" {...handlers}>
          <div
            className="relative mx-auto w-full"
            style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}
            role="group"
            aria-label={`Map of the Phase ${phase} zero-emission freight corridors and the truck charging sites near them`}
          >
            <div aria-hidden className="map-layer bg-land" style={{ maskImage: "url(/layers/land.svg)" }} />
            <div
              aria-hidden
              className="map-layer bg-line-strong"
              style={{ maskImage: "url(/layers/borders.svg)" }}
            />
            {(["hubs-1", "hubs-3", "hubs-4"] as const).map((layer) => (
              <div
                key={layer}
                aria-hidden
                className={cx(
                  "map-layer bg-ink transition-opacity duration-300 motion-reduce:transition-none",
                  HUB_LAYER[phase] === layer ? "opacity-100" : "opacity-0",
                )}
                style={{ maskImage: `url(/corridors/layers/${layer}.svg)` }}
              />
            ))}
            {[...PHASES].reverse().map((p) => (
              <div
                key={p}
                aria-hidden
                className={cx(
                  "map-layer transition-opacity duration-300 motion-reduce:transition-none",
                  PHASE_COLOR[p],
                  p <= phase ? "opacity-100" : "opacity-0",
                )}
                style={{ maskImage: `url(/corridors/layers/phase-${p}.svg)` }}
              />
            ))}

            {ports.map((port, index) => (
              <span
                key={port.name}
                data-tip={marks.length + index}
                role="img"
                tabIndex={0}
                aria-label={`${port.name}, ${port.city ? `${port.city}, ` : ""}${port.state}. Principal port in Phases 1 and 2.`}
                className="absolute z-10 block size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-ink outline-offset-4"
                style={{ left: percent(port.x, USA_WIDTH), top: percent(port.y, USA_HEIGHT) }}
              />
            ))}

            {marks.map((mark, index) => {
              const heavy = mark.vehicleClass === "HD";
              const on = mark.phase !== null && mark.phase <= phase;
              return (
                <Link
                  key={mark.id}
                  href={`/sites/${mark.id}`}
                  data-tip={index}
                  aria-label={`${mark.name}, ${mark.place}. ${heavy ? "Heavy-duty" : "Medium-duty"}, ${
                    mark.planned ? "planned" : "open"
                  }. ${on ? `Within ${threshold} miles of a Phase ${mark.phase} corridor.` : `Not within ${threshold} miles of a Phase ${phase} corridor.`}`}
                  className={cx(
                    "absolute block -translate-x-1/2 -translate-y-1/2 transition-[opacity,scale] duration-300 hover:scale-150 focus-visible:scale-150 motion-reduce:transition-none",
                    siteLampClass({ heavy, planned: mark.planned, megawatt: mark.megawatt }),
                    on ? "opacity-100" : "opacity-25",
                  )}
                  style={{ left: percent(mark.x, USA_WIDTH), top: percent(mark.y, USA_HEIGHT) }}
                />
              );
            })}

            <div
              aria-hidden
              className="note absolute right-0 bottom-[3%]"
              style={{ width: percent(500 * USA_UNITS_PER_MILE, USA_WIDTH) }}
            >
              <div className="flex items-center">
                <span className="h-2 w-px bg-ink-3" />
                <span className="h-px flex-1 bg-ink-3" />
                <span className="h-2 w-px bg-ink-3" />
              </div>
              <div className="mt-1.5 text-center">500 mi</div>
            </div>
          </div>

          {tipMark && tip ? (
            <TipBox tip={tip}>
              <p className="font-medium">{tipMark.name}</p>
              <p className="text-ink-2">{tipMark.place}</p>
              <p className="num mt-1 text-ink-2">
                {tipMark.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty"},{" "}
                {tipMark.planned ? "planned" : "open"}
                {". "}
                {formatPower(tipMark.maxKw)}, {plural(tipMark.ports, "fast port")}
              </p>
              <p className="mt-1 text-ink-2">
                {tipMark.phase
                  ? `Within ${threshold} mi of a Phase ${tipMark.phase} corridor`
                  : `Not within ${threshold} mi of any corridor`}
              </p>
            </TipBox>
          ) : null}
          {tipPort && tip ? (
            <TipBox tip={tip}>
              <p className="font-medium">{tipPort.name}</p>
              <p className="text-ink-2">Principal port in Phases 1 and 2</p>
            </TipBox>
          ) : null}
        </div>

        <figcaption className="mt-auto border-t border-line-strong px-5 py-3.5">
          <ul className="note flex flex-wrap gap-x-5 gap-y-2">
            {PHASES.filter((p) => p <= phase).map((p) => (
              <li key={p} className="flex items-center gap-2">
                <span aria-hidden className={cx("w-5", PHASE_COLOR[p], PHASE_LEGEND_HEIGHT[p])} /> Phase {p}{" "}
                corridor
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 border border-ink/70 bg-ink/15" /> Hub area
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2 rotate-45 border border-ink" /> Principal port
            </li>
            <li className="flex items-center gap-2">
              <Lamp kind="hd" /> Heavy-duty
            </li>
            <li className="flex items-center gap-2">
              <Lamp kind="md" /> Medium-duty
            </li>
            <li className="flex items-center gap-2">
              <Lamp kind="hd-planned" /> Planned
            </li>
            <li className="flex items-center gap-2">
              <Lamp kind="hd" className="opacity-25" /> More than {threshold} mi from these corridors
            </li>
          </ul>
        </figcaption>
      </figure>

      <div className="flex min-w-0 flex-col border border-line-strong bg-panel p-5">
        <PhaseNotes stat={stat} national={national} threshold={threshold} />
      </div>
    </div>
  );
}
