"use client";

import Link from "next/link";
import { useState } from "react";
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
    <div aria-live="polite">
      <p className="note text-ink-3">
        Phase {stat.phase} / {stat.years}
      </p>
      <h3 className="mt-3 text-3xl leading-[1.05] font-medium tracking-[-0.03em]">{stat.outcome}</h3>
      <p className="mt-5 text-xl leading-snug">
        {formatNumber(stat.heavyOpen)} of the {formatNumber(national)} open sites that federal records mark
        for heavy-duty trucks sit within {threshold} miles of the Phase {stat.phase} corridors.
      </p>
      <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-2">
        {formatNumber(stat.truckOpen)} open sites there take a medium-duty truck or larger, and{" "}
        {plural(stat.heavyPlanned, "more heavy-duty site is", "more heavy-duty sites are")} planned. The
        corridors run {formatNumber(stat.miles)} miles in the federal map file; the strategy&rsquo;s Table 1
        gives about {formatNumber(stat.strategyMiles)} ({stat.strategyShare}% of the freight network).
      </p>
      <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-2">
        {stat.phase === 4
          ? `The Phase 4 hub map is ${plural(stat.hubAreas.length, "area")}, the contiguous states drawn as one, so a count of hubs says little here; ${formatNumber(reached)} of them ${reached === 1 ? "holds" : "hold"} an open heavy-duty site.`
          : `${formatNumber(reached)} of the ${formatNumber(stat.hubAreas.length)} hub areas drawn for ${
              shared ? `Phases ${stat.sharedHubFile.join(" and ")}` : `Phase ${stat.phase}`
            } ${reached === 1 ? "holds" : "hold"} at least one open heavy-duty site.`}
      </p>
      {stat.phase !== 4 ? (
        <>
          <p className="note mt-6 text-ink-3">Hub areas, named by the two largest places inside</p>
          <ul className="mt-2 grid grid-cols-1 border-t border-line-strong text-sm sm:grid-cols-2">
            {stat.hubAreas.map((area) => (
              <li
                key={area.name}
                className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 pr-3"
              >
                <span className={area.reached ? "text-ink" : "text-ink-3"}>{area.name}</span>
                <span className="note shrink-0 text-ink-3">{area.reached ? "Has one" : "None"}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/**
 * Figure 1 of the corridor page: the federal zero-emission freight corridors,
 * phase by phase, with the sites federal records mark for trucks on top. Sites
 * within the threshold of the chosen phase's corridors are drawn full strength.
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
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <figure className="border border-line-strong">
        <div ref={ref} className="sheet relative overflow-hidden" {...handlers}>
          <figcaption className="note flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-3.5 text-ink-3">
            <span>Fig. 1 / Zero-emission freight corridors and truck charging</span>
            <span className="num shrink-0">As of {asOf}</span>
          </figcaption>

          <div
            className="relative mx-auto my-2 w-[94%]"
            style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}
            role="group"
            aria-label={`Map of the Phase ${phase} zero-emission freight corridors and the truck charging sites near them`}
          >
            <div aria-hidden className="map-layer bg-land" style={{ maskImage: "url(/layers/land.svg)" }} />
            <div
              aria-hidden
              className="map-layer bg-line"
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
                    heavy ? (mark.megawatt ? "z-20 size-3.5" : "z-20 size-2.5") : "z-10 size-[5px]",
                    mark.planned
                      ? heavy
                        ? "border-[1.5px] border-hd bg-paper"
                        : "border border-md bg-paper"
                      : heavy
                        ? "bg-hd shadow-[0_0_0_2px_var(--paper),0_0_22px_3px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
                        : "bg-md shadow-[0_0_0_1px_var(--paper)]",
                    on ? "opacity-100" : "opacity-25",
                  )}
                  style={{ left: percent(mark.x, USA_WIDTH), top: percent(mark.y, USA_HEIGHT) }}
                />
              );
            })}

            <div
              aria-hidden
              className="note absolute right-0 bottom-[3%] text-ink-3"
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

          <ul className="note flex flex-wrap gap-x-5 gap-y-2 px-4 pb-3.5 text-ink-2">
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
              <span aria-hidden className="size-2.5 bg-hd" /> Heavy-duty
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-[5px] bg-md" /> Medium-duty
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 border-[1.5px] border-hd" /> Planned
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 bg-hd opacity-25" /> More than {threshold} mi from these
              corridors
            </li>
          </ul>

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

        <SegmentedControl
          variant="tabs"
          aria-label="Corridor phase"
          className="border-t border-line-strong"
          value={String(phase)}
          onValueChange={(next) => {
            if (next) setPhase(Number(next) as Phase);
          }}
        >
          {phases.map((entry) => (
            <SegmentedItem key={entry.phase} variant="tabs" value={String(entry.phase)}>
              <span className="flex items-center gap-2.5">
                <span className="note grid size-[1.125rem] shrink-0 place-items-center border border-line-strong font-medium group-data-checked:border-ink group-data-checked:bg-ink group-data-checked:text-paper">
                  {entry.phase}
                </span>
                <span className="font-medium">Phase {entry.phase}</span>
              </span>
              <span className="num mt-1 block pl-[1.75rem] text-sm text-ink-2">
                {entry.years}, {formatNumber(entry.miles)} mi
              </span>
            </SegmentedItem>
          ))}
        </SegmentedControl>
      </figure>

      <div className="border border-line-strong bg-panel p-6 sm:p-8">
        <PhaseNotes stat={stat} national={national} threshold={threshold} />
      </div>
    </div>
  );
}
