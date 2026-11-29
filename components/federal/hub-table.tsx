"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import type { FederalLabelKind } from "@/lib/hubs/federal";
import type { FederalRow } from "@/lib/hubs/federal-summary";

export interface LabelFilter {
  kind: FederalLabelKind;
  label: string;
  count: number;
}

type Value = FederalLabelKind | "all";

/** The address bar's `?label=`, when it names a filter that has hubs; otherwise every hub. */
function valueFrom(raw: string | null, filters: readonly LabelFilter[]): Value {
  return filters.find((filter) => filter.kind === raw)?.kind ?? "all";
}

/**
 * Every open hub and what federal records say about it, with one filter per
 * label. The filter lives in the address bar (`?label=missing`), so a
 * filtered view can be shared. Needs a Suspense boundary: see HubTableView
 * for the version without the address bar.
 */
export function HubTable({
  rows,
  filters,
  total,
}: {
  rows: FederalRow[];
  filters: LabelFilter[];
  total: number;
}) {
  const params = useSearchParams();
  const value = valueFrom(params.get("label"), filters);

  function choose(next: Value) {
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("label");
    else url.searchParams.set("label", next);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  return <HubTableView rows={rows} filters={filters} total={total} value={value} onChange={choose} />;
}

const CELL = "py-3 pr-4 align-top first:pl-5 last:pr-5";
const LINK = "underline decoration-line-strong underline-offset-2 hover:decoration-ink";

/** The table itself, for a given filter. The prerendered page shows it unfiltered. */
export function HubTableView({
  rows,
  filters,
  total,
  value = "all",
  onChange,
}: {
  rows: FederalRow[];
  filters: LabelFilter[];
  total: number;
  value?: Value;
  onChange?: (value: Value) => void;
}) {
  const shown = value === "all" ? rows : rows.filter((row) => row.kind === value);

  return (
    <>
      <div className="px-5">
        <SegmentedControl
          aria-label="Show"
          value={value}
          onValueChange={(next) => onChange?.((next as Value | null) ?? "all")}
        >
          <SegmentedItem value="all">
            All <span className="num ml-1 opacity-70">{formatNumber(total)}</span>
          </SegmentedItem>
          {filters.map((filter) => (
            <SegmentedItem key={filter.kind} value={filter.kind}>
              {filter.label} <span className="num ml-1 opacity-70">{formatNumber(filter.count)}</span>
            </SegmentedItem>
          ))}
        </SegmentedControl>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">
            Open hubs and what federal station records say about each, with a link to the record or to the
            locator&rsquo;s form for telling it about a missing one.
          </caption>
          <thead>
            <tr className="note border-y border-line-strong">
              <th scope="col" className={cx(CELL, "py-2.5 font-normal md:w-[19rem]")}>
                Hub
              </th>
              <th scope="col" className={cx(CELL, "py-2.5 font-normal whitespace-nowrap")}>
                Federal record
              </th>
              <th scope="col" className={cx(CELL, "hidden py-2.5 font-normal md:table-cell")}>
                What the federal record shows
              </th>
              <th scope="col" className={cx(CELL, "hidden py-2.5 font-normal md:table-cell")}>
                <span className="sr-only">Link</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.slug} className="border-b border-line last:border-b-0">
                <th scope="row" className={cx(CELL, "font-normal")}>
                  <Link href={`/hubs/${row.slug}`} className={cx("font-medium", LINK)}>
                    {row.name}
                  </Link>
                  <span className="note mt-1 block">
                    {row.city}, {row.state}
                    {row.chargers ? `, ${row.chargers}` : null}
                  </span>
                  {row.record ? (
                    <span className="mt-1.5 block text-sm text-ink-2 md:hidden">{row.record}</span>
                  ) : null}
                </th>
                <td className={CELL}>
                  <span className={cx("font-medium", row.kind === "matches" && "text-ok")}>{row.label}</span>
                  {row.detail ? <span className="note mt-1 block">{row.detail}</span> : null}
                  {row.locator ? (
                    <span className="mt-1.5 block text-sm md:hidden">
                      <Locator locator={row.locator} name={row.name} />
                    </span>
                  ) : null}
                </td>
                <td className={cx(CELL, "hidden text-ink-2 md:table-cell")}>{row.record}</td>
                <td className={cx(CELL, "hidden whitespace-nowrap md:table-cell")}>
                  {row.locator ? <Locator locator={row.locator} name={row.name} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Locator({ locator, name }: { locator: NonNullable<FederalRow["locator"]>; name: string }) {
  const label =
    locator.id === null
      ? `Tell the federal station locator that ${name} is missing`
      : `${locator.text} ${locator.id} for ${name}`;
  return (
    <a href={locator.href} aria-label={label} className={LINK}>
      {locator.text}
    </a>
  );
}
