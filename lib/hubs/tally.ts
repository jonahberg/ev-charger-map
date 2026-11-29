/**
 * The two small counts under the front page's map: open hubs by operator and
 * by the year they opened. Pure; each count keeps confirmed and reported hubs
 * apart, since the site says both wherever it counts hubs.
 */
import { formatNumber } from "../format";

export interface TallyRow {
  key: string;
  label: string;
  confirmed: number;
  /** Rest on press reports alone. */
  reported: number;
}

export const tallyTotal = (row: Pick<TallyRow, "confirmed" | "reported">) => row.confirmed + row.reported;

/** "8", "7, 4 reported" when some rest on the press, or "1 reported" when all do. */
export function tallyText(row: Pick<TallyRow, "confirmed" | "reported">): string {
  const total = formatNumber(tallyTotal(row));
  if (!row.reported) return total;
  return row.confirmed ? `${total}, ${formatNumber(row.reported)} reported` : `${total} reported`;
}

function add(rows: Map<string, TallyRow>, key: string, label: string, reported: boolean) {
  const row = rows.get(key) ?? { key, label, confirmed: 0, reported: 0 };
  if (reported) row.reported += 1;
  else row.confirmed += 1;
  rows.set(key, row);
}

/** One row per operator, most hubs first, then by name. */
export function byOperator(hubs: readonly { operator: string; reported: boolean }[]): TallyRow[] {
  const rows = new Map<string, TallyRow>();
  for (const hub of hubs) add(rows, hub.operator, hub.operator, hub.reported);
  return [...rows.values()].sort((a, b) => tallyTotal(b) - tallyTotal(a) || a.label.localeCompare(b.label));
}

export interface YearTally {
  /** Every year from the first to the last a hub opened in, oldest first, empty years included. */
  years: TallyRow[];
  /** Hubs no source gives an opening date for. */
  undated: number;
}

export function byYear(hubs: readonly { openedYear: number | null; reported: boolean }[]): YearTally {
  const rows = new Map<string, TallyRow>();
  let undated = 0;
  for (const hub of hubs) {
    if (hub.openedYear === null) undated += 1;
    else add(rows, String(hub.openedYear), String(hub.openedYear), hub.reported);
  }
  const known = [...rows.keys()].map(Number);
  if (!known.length) return { years: [], undated };
  const years: TallyRow[] = [];
  for (let year = Math.min(...known); year <= Math.max(...known); year += 1) {
    const key = String(year);
    years.push(rows.get(key) ?? { key, label: key, confirmed: 0, reported: 0 });
  }
  return { years, undated };
}
