import { quarterKey, quarterRange, type SiteRow } from "@/lib/data/overview";
import { cx } from "@/lib/cx";
import { formatDate, formatNumber } from "@/lib/format";
import { Dimension } from "./figure";
import { tip } from "./tip";

const PITCH = 14;

/** How far through its quarter a date falls, 0 to 1. */
function quarterFraction(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  const startMonth = Math.floor((month - 1) / 3) * 3;
  const start = Date.UTC(year, startMonth, 1);
  const end = Date.UTC(year, startMonth + 3, 1);
  return (Date.UTC(year, month - 1, day) - start) / (end - start);
}

/**
 * Figure: each planned truck site as a hollow square in the quarter its
 * record expects it to open, with the snapshot date drawn across, so the
 * dates that have already passed sit to its left.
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
  const nowLeft = ((nowIndex + quarterFraction(date)) / quarters.length) * 100;

  return (
    <div aria-hidden>
      <div className="relative" style={{ height: tallest * PITCH + 40 }}>
        <span className="absolute inset-y-0 left-0 bg-ink/[0.035]" style={{ width: `${nowLeft}%` }} />
        <span className="absolute inset-y-0 w-px bg-ink" style={{ left: `${nowLeft}%` }} />
        <span
          className="note absolute top-0 pr-2 text-right whitespace-nowrap text-ink-2"
          style={{ right: `${100 - nowLeft}%` }}
        >
          Date passed
          <span className="mt-1 block text-ink-3">Snapshot {formatDate(date)}</span>
        </span>
        <div className="absolute inset-x-0 bottom-0 flex border-b border-line-strong">
          {columns.map((column, index) => (
            <div key={quarters[index]} className="flex flex-1 flex-col-reverse items-center gap-1 pb-1">
              {column.map((site) => (
                <span
                  key={site.id}
                  className={cx(
                    "block size-2.5 transition-[scale] duration-150 hover:scale-150 motion-reduce:transition-none",
                    site.vehicleClass === "HD" ? "border-[1.5px] border-hd" : "border-[1.5px] border-md",
                  )}
                  data-tip={tip({
                    title: site.name,
                    lines: [
                      {
                        value: site.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty",
                        label: "planned",
                        kind: site.vehicleClass === "HD" ? "hd-planned" : "md-planned",
                      },
                    ],
                    note: `${site.city}, ${site.state}. Expected ${formatDate(site.expected!)}.`,
                  })}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex">
        {quarters.map((key, index) => {
          const [year, quarter] = key.split("-");
          const showYear = quarter === "Q1" || index === 0;
          return (
            <div key={key} className="note num flex-1 pt-2 text-center text-ink-3">
              <span className="max-sm:hidden">{quarter}</span>
              <span className={cx("block", !showYear && "invisible")}>{year}</span>
            </div>
          );
        })}
      </div>
      {passed > 0 ? (
        <div className="relative mt-4 h-8">
          <Dimension
            className="absolute top-0 left-0"
            style={{ width: `${nowLeft}%` }}
            label={`${formatNumber(passed)} ${passed === 1 ? "date" : "dates"} passed`}
          />
        </div>
      ) : null}
    </div>
  );
}
