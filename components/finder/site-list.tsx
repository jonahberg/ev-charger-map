"use client";

import { memo, type ReactNode } from "react";
import { Listbox, ListboxItem } from "@/components/ui/listbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cx } from "@/lib/cx";
import { VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import type { SortKey } from "@/lib/finder/state";
import type { FinderSite } from "@/lib/finder/types";
import { formatNumber, formatPower } from "@/lib/format";
import { markSize } from "@/lib/map/marks";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "ports", label: "Most ports" },
  { value: "power", label: "Highest power" },
  { value: "nearest", label: "Nearest to map center" },
];

/** The square a site gets on the map, at list size. */
export function SiteMark({ site, className }: { site: FinderSite; className?: string }) {
  const size = markSize(site);
  const planned = site.status === "P";
  return (
    <span aria-hidden className={cx("grid size-3.5 shrink-0 place-items-center", className)}>
      <span
        className={cx(
          size === "ctx"
            ? "size-1 rounded-full bg-dust"
            : size === "md"
              ? planned
                ? "size-[5px] border border-md"
                : "size-[5px] bg-md"
              : cx(
                  size === "mw" ? "size-3.5" : "size-2.5",
                  planned
                    ? "border-[1.5px] border-hd"
                    : "bg-hd shadow-[0_0_10px_1px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
                ),
        )}
      />
    </span>
  );
}

export function Badge({ n, active }: { n: number; active: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "note num grid h-[1.125rem] min-w-[1.125rem] shrink-0 place-items-center px-0.5 font-medium transition-colors",
        active ? "bg-ink text-paper" : "border border-line-strong text-ink-3",
      )}
    >
      {n}
    </span>
  );
}

function detail(site: FinderSite): string {
  const place = [site.city, site.state].filter(Boolean).join(", ");
  if (site.truck) return place;
  return `${place}${place ? ". " : ""}Class ${site.vehicleClass === "LD" ? "marked light-duty only" : "not reported"}`;
}

const Row = memo(function Row({
  site,
  n,
  hovered,
  selected,
  onHover,
}: {
  site: FinderSite;
  n: number;
  hovered: boolean;
  selected: boolean;
  onHover: (id: number | null) => void;
}) {
  const status = site.status === "P" ? "Planned" : site.status === "T" ? "Temporarily unavailable" : null;
  return (
    <ListboxItem
      value={String(site.id)}
      label={site.name ?? undefined}
      onPointerEnter={() => onHover(site.id)}
      onPointerLeave={() => onHover(null)}
      data-hovered={hovered || undefined}
      className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-start gap-x-3 border-b border-line px-4 py-2.5 data-hovered:bg-panel"
      aria-label={`${site.name ?? "Site"}, ${detail(site)}. ${VEHICLE_CLASS_LABEL[site.vehicleClass ?? "none"]}${status ? `, ${status.toLowerCase()}` : ""}. ${site.maxKw ? formatPower(site.maxKw) : "Power not reported"}, ${formatNumber(site.ports)} ports.`}
    >
      <Badge n={n} active={hovered || selected} />
      <SiteMark site={site} className="mt-[0.15rem]" />
      <span className="min-w-0">
        <span className={cx("block truncate text-sm leading-snug", site.name ? "text-ink" : "text-ink-3")}>
          {site.name ?? "Loading the name"}
        </span>
        <span className="block truncate text-[0.8125rem] leading-snug text-ink-3">{detail(site)}</span>
        {status ? <span className="note mt-1 block text-ink-2">{status}</span> : null}
      </span>
      <span className="num text-right text-sm leading-snug">
        <span className={cx("block", site.maxKw ? "text-ink" : "text-[0.8125rem] text-ink-3")}>
          {site.maxKw ? formatPower(site.maxKw) : "Power not reported"}
        </span>
        <span className="block text-[0.8125rem] text-ink-3">
          {formatNumber(site.ports)} {site.ports === 1 ? "port" : "ports"}
        </span>
      </span>
      {selected ? <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-ink" /> : null}
    </ListboxItem>
  );
});

/**
 * The sites in the current map view, heavy-duty first. One tab stop: arrow
 * keys move through the rows (and ring each one on the map), Enter opens it.
 */
export function SiteList({
  rows,
  numbers,
  selectedId,
  hoveredId,
  sort,
  caption,
  empty,
  onSort,
  onSelect,
  onHover,
}: {
  rows: readonly FinderSite[];
  numbers: ReadonlyMap<number, number>;
  selectedId: number | null;
  hoveredId: number | null;
  sort: SortKey;
  caption: ReactNode;
  empty: ReactNode;
  onSort: (sort: SortKey) => void;
  onSelect: (id: number) => void;
  onHover: (id: number | null) => void;
}) {
  return (
    <section aria-label="Sites in view">
      <div className="sticky top-0 z-10 bg-paper">
        <div className="flex items-center justify-between gap-3 border-b border-line-strong px-4 py-2">
          <span className="note text-ink-3">Sites in view</span>
          <Select items={SORTS} value={sort} onValueChange={(next) => next && onSort(next as SortKey)}>
            <SelectTrigger
              aria-label="Sort the list"
              className="h-8 w-auto min-w-0 border-transparent pl-2 text-ink-2 hover:border-line-strong"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" className="w-56">
              {SORTS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <span className="flex-1">{option.label}</span>
                  <SelectItemIndicator />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="note grid grid-cols-[1.125rem_minmax(0,1fr)_auto] gap-x-3 border-b border-line px-4 py-1.5 text-ink-3">
          <span>No.</span>
          <span className="pl-[1.625rem]">Site</span>
          <span className="text-right">Power, ports</span>
        </div>
      </div>
      <div>
        {rows.length ? (
          <Listbox
            aria-label="Sites in view"
            activation="manual"
            value={selectedId ? String(selectedId) : null}
            onValueChange={(next) => {
              if (typeof next === "string" && next) onSelect(Number(next));
            }}
            onHighlight={(value) => onHover(typeof value === "string" ? Number(value) : null)}
          >
            {rows.map((site) => (
              <Row
                key={site.id}
                site={site}
                n={numbers.get(site.id) ?? 0}
                hovered={site.id === hoveredId}
                selected={site.id === selectedId}
                onHover={onHover}
              />
            ))}
          </Listbox>
        ) : (
          empty
        )}
        {caption}
      </div>
    </section>
  );
}
