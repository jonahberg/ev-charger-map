import Link from "next/link";
import { cx } from "@/lib/cx";
import type { StateRow } from "@/lib/data/states";
import { formatNumber, plural } from "@/lib/format";
import { TILE_COLUMNS, TILE_ROWS, TILES } from "@/lib/geo/tile-grid";

/** What a place's lamp says: an open heavy-duty site, medium-duty only, or neither. */
export function tileKind(row: StateRow): "hd" | "md" | "none" {
  if (row.hd > 0) return "hd";
  if (row.md > 0) return "md";
  return "none";
}

const LAMP = {
  hd: "bg-hd shadow-[0_0_14px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
  md: "bg-md",
  none: "bg-lamp-off",
};

function label(row: StateRow): string {
  if (row.hd > 0) {
    return `${row.name}: ${plural(row.hd, "open site")} marked for heavy-duty trucks, ${formatNumber(row.md)} for medium-duty.`;
  }
  if (row.md > 0)
    return `${row.name}: ${plural(row.md, "open site")} marked for medium-duty trucks, none for heavy-duty.`;
  return `${row.name}: no open site marked for trucks.`;
}

/**
 * Every state, DC and Puerto Rico as one lamp on a grid shaped roughly like
 * the country: amber where an open site is marked for heavy-duty trucks, blue
 * where only medium-duty, dark where neither. Each lamp links to its state.
 */
export function StateTiles({ rows }: { rows: StateRow[] }) {
  const byCode = new Map(rows.map((row) => [row.code, row]));
  return (
    <ul
      className="grid w-full max-w-[34rem] gap-y-1"
      style={{
        gridTemplateColumns: `repeat(${TILE_COLUMNS}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${TILE_ROWS}, auto)`,
      }}
    >
      {TILES.map((tile) => {
        const row = byCode.get(tile.code);
        if (!row) return null;
        const kind = tileKind(row);
        return (
          <li key={tile.code} style={{ gridColumn: tile.column + 1, gridRow: tile.row + 1 }}>
            <Link
              href={`/states/${row.slug}`}
              aria-label={label(row)}
              className="group flex flex-col items-center gap-1 py-1 transition-colors hover:bg-paper"
            >
              <span aria-hidden className={cx("size-3 rounded-full sm:size-3.5", LAMP[kind])} />
              <span
                aria-hidden
                className={cx(
                  "text-[0.6875rem] leading-none sm:text-xs",
                  kind === "none" ? "text-ink-3" : "text-ink-2 group-hover:text-ink",
                )}
              >
                {tile.code}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
