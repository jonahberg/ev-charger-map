"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Toggle, ToggleGroup } from "@/components/ui/toggle";
import { formatNumber } from "@/lib/format";
import {
  FILTER_PARAM,
  filterHref,
  HUB_FILTERS,
  isFilterId,
  parseFilter,
  type FilterId,
} from "@/lib/hubs/filter";
import type { BoardRow } from "./board-types";
import { HubMap } from "./hub-map";
import { HubTable } from "./hub-table";

interface BoardProps {
  rows: BoardRow[];
  counts: Record<FilterId, number>;
}

/**
 * The board with the filter the URL asks for. It reads the URL, so the page
 * prerenders the default filter as this component's Suspense fallback and the
 * browser swaps in the linked one.
 */
export function HubBoardFromUrl(props: BoardProps) {
  const filter = parseFilter(useSearchParams().get(FILTER_PARAM));
  return <HubBoard {...props} filter={filter} />;
}

/** The filters, the map and the list, all showing the hubs one filter keeps. */
export function HubBoard({ rows, counts, filter }: BoardProps & { filter: FilterId }) {
  const shown = useMemo(() => rows.filter((row) => row.filters.includes(filter)), [rows, filter]);
  const active = HUB_FILTERS.find((item) => item.id === filter) ?? HUB_FILTERS[0];

  return (
    <>
      <ToggleGroup
        variant="chips"
        aria-label="Show"
        value={[filter]}
        deselectable={false}
        onValueChange={(value) => {
          const next = value[0];
          // Native history updates sync with useSearchParams, so the board follows the URL.
          if (isFilterId(next) && next !== filter) window.history.pushState(null, "", filterHref(next));
        }}
      >
        {HUB_FILTERS.map((item) => (
          <Toggle
            key={item.id}
            variant="chips"
            value={item.id}
            disabled={counts[item.id] === 0}
            className="group"
          >
            {item.label}
            <span className="num text-ink-2 group-data-pressed:text-paper">
              {formatNumber(counts[item.id])}
            </span>
          </Toggle>
        ))}
      </ToggleGroup>

      {/* From lg up the map keeps its place while the list scrolls past it. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <HubMap rows={shown} className="lg:sticky lg:top-6" />
        <HubTable rows={shown} label={active.label} />
      </div>
    </>
  );
}
