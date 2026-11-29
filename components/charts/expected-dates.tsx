import type { CSSProperties } from "react";
import { quarterKey, quarterRange, type SiteRow } from "@/lib/data/overview";
import { formatDate, formatNumber } from "@/lib/format";
import { tip } from "./tip";

/** One lamp's pitch in a column, in pixels. */
const PITCH = 12;

/**
 * Each planned truck site as a hollow lamp in the quarter its record expects
 * it to open, heavy-duty at the foot of each column, with the snapshot date
 * drawn across. The axis is in whole quarters, so the line stands in the
 * middle of the snapshot's quarter and that quarter's lamps split around it:
 * dates already passed on its left, dates still ahead on its right.
 */
export function ExpectedDates({ sites, date, passed }: { sites: SiteRow[]; date: string; passed: number }) {
  const dated = sites.filter((site) => site.expected);
  if (dated.length === 0) return null;
  const expected = dated.map((site) => site.expected!).sort();
  const first = expected[0] < date ? expected[0] : date;
  const last = expected.at(-1)! > date ? expected.at(-1)! : date;
  const quarters = quarterRange(first, last);
  const columns = quarters.map((key) =>
    dated
      .filter((site) => quarterKey(site.expected!) === key)
      .sort(
        (a, b) =>
          Number(a.vehicleClass === "MD") - Number(b.vehicleClass === "MD") ||
          a.expected!.localeCompare(b.expected!),
      ),
  );
  const tallest = Math.max(...columns.map((column) => column.length), 1);
  const nowIndex = quarters.indexOf(quarterKey(date));
  const nowLeft = ((nowIndex + 0.5) / quarters.length) * 100;

  const lamp = (site: SiteRow) => {
    const heavy = site.vehicleClass === "HD";
    return (
      <span
        key={site.id}
        className="lamps-hollow block size-2.5 transition-[scale] duration-150 hover:scale-150 motion-reduce:transition-none"
        style={{ "--lamp": heavy ? "var(--hd)" : "var(--md)" } as CSSProperties}
        data-tip={tip({
          title: site.name,
          lines: [
            {
              value: heavy ? "Heavy-duty" : "Medium-duty",
              label: "planned",
              kind: heavy ? "hd-planned" : "md-planned",
            },
          ],
          note: `${site.city}, ${site.state}. Expected ${formatDate(site.expected!)}.`,
        })}
      />
    );
  };

  return (
    <div aria-hidden className="flex flex-1 flex-col">
      <div className="relative flex-1" style={{ minHeight: tallest * PITCH + 48 }}>
        <span className="absolute inset-y-0 left-0 bg-ink/[0.04]" style={{ width: `${nowLeft}%` }} />
        <span className="absolute inset-y-0 w-px bg-ink-2" style={{ left: `${nowLeft}%` }} />
        <span
          className="note absolute top-0 pr-2.5 text-right whitespace-nowrap"
          style={{ right: `${100 - nowLeft}%` }}
        >
          <span className="text-ink">
            {formatNumber(passed)} {passed === 1 ? "date" : "dates"} passed
          </span>
          <span className="block">as of {formatDate(date)}</span>
        </span>
        <div className="absolute inset-x-0 bottom-0 flex border-b border-line-strong">
          {columns.map((column, index) =>
            index === nowIndex ? (
              <div key={quarters[index]} className="flex flex-1 items-end justify-center gap-1.5 pb-1">
                <div className="flex w-2.5 flex-col-reverse gap-0.5">
                  {column.filter((site) => site.expected! < date).map(lamp)}
                </div>
                <div className="flex w-2.5 flex-col-reverse gap-0.5">
                  {column.filter((site) => site.expected! >= date).map(lamp)}
                </div>
              </div>
            ) : (
              <div key={quarters[index]} className="flex flex-1 flex-col-reverse items-center gap-0.5 pb-1">
                {column.map(lamp)}
              </div>
            ),
          )}
        </div>
      </div>
      <div className="flex">
        {quarters.map((key, index) => {
          const [year, quarter] = key.split("-");
          const showYear = quarter === "Q1" || index === 0;
          return (
            <div key={key} className="note num flex-1 pt-2 text-center">
              <span className="max-sm:hidden">{quarter}</span>
              <span className="block max-sm:hidden">{showYear ? year : "\u00a0"}</span>
              <span className="block sm:hidden">{showYear ? `’${year.slice(2)}` : "\u00a0"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
