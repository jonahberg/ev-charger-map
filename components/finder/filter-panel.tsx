"use client";

import type { ReactNode } from "react";
import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Radio, RadioGroup } from "@/components/ui/radio";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider, SliderValue } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Toggle, ToggleGroup } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";
import { networkName, STATE_NAMES } from "@/lib/data/labels";
import { POWER_STOPS, type Filters, type MinPower, type Reach, type StatusFilter } from "@/lib/finder/state";
import { FILTER_CONNECTORS, type FilterConnector } from "@/lib/finder/types";
import { formatNumber, formatPower } from "@/lib/format";

const POWER_LABELS = ["Any", "150 kW", "350 kW", "1 MW"];

export interface FacetCounts {
  reach: Record<Reach, number | null>;
  networks: Map<string, number>;
  states: Map<string, number>;
  saved: number;
}

function Row({
  label,
  value,
  children,
  htmlFor,
}: {
  label: string;
  value?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="border-b border-line px-4 pt-3 pb-3.5">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="note text-ink-3" id={htmlFor ? `${htmlFor}-label` : undefined}>
          {label}
        </span>
        {value ? <span className="note num text-ink-2">{value}</span> : null}
      </div>
      {children}
    </div>
  );
}

const REACH_OPTIONS: { value: Reach; label: string; detail: string }[] = [
  { value: "hd", label: "Heavy-duty", detail: "Class 7–8" },
  { value: "trucks", label: "Medium-duty or larger", detail: "Class 3–8" },
  {
    value: "every",
    label: "Every fast-charging site",
    detail: "Adds sites marked light-duty only or not reported",
  },
];

/**
 * The filters, laid out like a parts list: one row per setting, each with a
 * lettered label. Every change goes straight to the caller, which keeps the
 * address bar in step.
 */
export function FilterPanel({
  filters,
  counts,
  onChange,
}: {
  filters: Filters;
  counts: FacetCounts;
  onChange: (next: Partial<Filters>) => void;
}) {
  const powerIndex = POWER_STOPS.indexOf(filters.minKw);
  const networks = [...counts.networks.entries()].sort(
    (a, b) => b[1] - a[1] || networkName(a[0]).localeCompare(networkName(b[0])),
  );
  if (filters.network && !counts.networks.has(filters.network)) networks.unshift([filters.network, 0]);
  const states = [...counts.states.entries()].sort((a, b) =>
    (STATE_NAMES[a[0]] ?? a[0]).localeCompare(STATE_NAMES[b[0]] ?? b[0]),
  );
  if (filters.state && !counts.states.has(filters.state)) states.unshift([filters.state, 0]);
  const stateItems = [
    { value: "all", label: "Every state" },
    ...states.map(([code]) => ({ value: code, label: STATE_NAMES[code] ?? code })),
  ];

  return (
    <div>
      <Field className="block border-b border-line px-4 pt-3 pb-3">
        <FieldLabel className="mb-2 block">Who can reach the site</FieldLabel>
        <RadioGroup
          value={filters.reach}
          onValueChange={(next) => {
            if (next) onChange({ reach: next as Reach });
          }}
          className="-mx-1.5"
        >
          {REACH_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-default items-start gap-2.5 px-1.5 py-1.5 hover:bg-panel"
            >
              <Radio value={option.value} className="mt-[0.3rem]" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-ink">{option.label}</span>
                <span className="block text-[0.8125rem] leading-snug text-ink-3">{option.detail}</span>
              </span>
              <span className="num text-sm text-ink-2">
                {counts.reach[option.value] === null ? "" : formatNumber(counts.reach[option.value]!)}
              </span>
            </label>
          ))}
        </RadioGroup>
      </Field>

      <Field className="block border-b border-line px-4 pt-3 pb-2">
        <Slider
          min={0}
          max={POWER_STOPS.length - 1}
          step={1}
          value={powerIndex < 0 ? 0 : powerIndex}
          format={(index: number) =>
            index === 0 ? "Any power" : `${formatPower(POWER_STOPS[index])} or more`
          }
          onValueChange={(value) => {
            const index = Array.isArray(value) ? value[0] : value;
            onChange({ minKw: POWER_STOPS[index] as MinPower });
          }}
          footer={
            <div aria-hidden className="note num relative mt-0.5 h-3.5 text-ink-3">
              {POWER_LABELS.map((label, index) => (
                <span
                  key={label}
                  className={cx(
                    "absolute top-0 whitespace-nowrap",
                    index === 0
                      ? "left-0"
                      : index === POWER_LABELS.length - 1
                        ? "right-0"
                        : "-translate-x-1/2",
                    index === powerIndex && "text-ink",
                  )}
                  style={
                    index > 0 && index < POWER_LABELS.length - 1
                      ? { left: `${(index / (POWER_LABELS.length - 1)) * 100}%` }
                      : undefined
                  }
                >
                  {label}
                </span>
              ))}
            </div>
          }
        >
          <div className="flex items-baseline justify-between">
            <FieldLabel>Minimum power</FieldLabel>
            <SliderValue className="note text-ink-2" />
          </div>
        </Slider>
      </Field>

      <Row label="Connector" value={filters.connectors.length ? "Any of these" : "Any"}>
        <ToggleGroup
          multiple
          aria-label="Connector"
          value={filters.connectors}
          onValueChange={(next) =>
            onChange({ connectors: FILTER_CONNECTORS.filter((c) => next.includes(c)) as FilterConnector[] })
          }
          className="flex w-full"
        >
          {FILTER_CONNECTORS.map((connector) => (
            <Toggle key={connector} value={connector} className="flex-1">
              {connector}
            </Toggle>
          ))}
        </ToggleGroup>
      </Row>

      <Row label="Status">
        <SegmentedControl
          aria-label="Status"
          value={filters.status}
          onValueChange={(next) => {
            if (next) onChange({ status: next as StatusFilter });
          }}
          className="flex w-full"
        >
          <SegmentedItem value="open" className="flex-1">
            Open
          </SegmentedItem>
          <SegmentedItem value="planned" className="flex-1">
            Planned
          </SegmentedItem>
          <SegmentedItem value="all" className="flex-1">
            All
          </SegmentedItem>
        </SegmentedControl>
      </Row>

      <div className="grid grid-cols-2 border-b border-line">
        <Field className="min-w-0 border-r border-line px-4 pt-3 pb-3.5">
          <Combobox
            value={filters.network}
            onValueChange={(next) => onChange({ network: (next as string | null) ?? null })}
            itemToLabel={(code) => networkName(code as string)}
          >
            <FieldLabel className="mb-2 block">Network</FieldLabel>
            <div className="relative">
              <ComboboxInput placeholder="Any network" className="pr-8" />
              <ComboboxClear aria-label="Clear network" className="absolute top-1 right-1">
                <svg
                  aria-hidden
                  viewBox="0 0 16 16"
                  className="size-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M3 3l10 10M13 3L3 13" />
                </svg>
              </ComboboxClear>
            </div>
            <ComboboxContent className="min-w-72">
              <ComboboxEmpty>No network by that name here.</ComboboxEmpty>
              <ComboboxList>
                {networks.map(([code, count]) => (
                  <ComboboxItem key={code} value={code} label={networkName(code)}>
                    <span className="min-w-0 flex-1 truncate">{networkName(code)}</span>
                    <span className="num text-ink-3">{formatNumber(count)}</span>
                  </ComboboxItem>
                ))}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </Field>
        <Field className="min-w-0 px-4 pt-3 pb-3.5">
          <Select
            items={stateItems}
            value={filters.state ?? "all"}
            onValueChange={(next) => onChange({ state: !next || next === "all" ? null : (next as string) })}
          >
            <FieldLabel className="mb-2 block">State</FieldLabel>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="min-w-64 overflow-y-auto">
              <SelectItem value="all" label="Every state">
                <span className="flex-1">Every state</span>
                <SelectItemIndicator />
              </SelectItem>
              {states.map(([code, count]) => (
                <SelectItem key={code} value={code} label={STATE_NAMES[code] ?? code}>
                  <span className="min-w-0 flex-1 truncate">{STATE_NAMES[code] ?? code}</span>
                  <span className="num text-ink-3">{formatNumber(count)}</span>
                  <SelectItemIndicator className="ml-0" />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <label className="flex cursor-default items-center gap-3 border-b border-line px-4 py-3 hover:bg-panel">
        <Switch
          checked={filters.saved}
          onCheckedChange={(checked) => onChange({ saved: checked === true })}
        />
        <span className="flex-1 text-sm text-ink">Only sites saved in this browser</span>
        <span className="num text-sm text-ink-2">{formatNumber(counts.saved)}</span>
      </label>
    </div>
  );
}
