import type { Growth, YearBucket } from "@/lib/data/overview";
import { formatShare } from "@/lib/data/overview";
import { formatDate, formatNumber } from "@/lib/format";
import { Dimension } from "./figure";
import { niceTicks } from "./scale";
import { tip } from "./tip";

const shortDate = (iso: string) => formatDate(iso).replace(/, \d{4}$/, "");

function bucketTip(bucket: YearBucket, growth: Growth): string {
  const trucks = bucket.HD + bucket.MD;
  const partial = bucket.to === growth.latestYear;
  return tip({
    title: bucket.from === bucket.to ? `Opened in ${bucket.label}` : `Opened ${bucket.from} to ${bucket.to}`,
    lines: [
      { value: formatNumber(bucket.HD), label: "heavy-duty", kind: "hd" },
      { value: formatNumber(bucket.MD), label: "medium-duty", kind: "md" },
      {
        value: formatShare(trucks, bucket.all),
        label: `of the ${formatNumber(bucket.all)} fast-charging sites that opened`,
      },
    ],
    note: partial ? `Through ${formatDate(growth.through)}, the date of this snapshot.` : undefined,
  });
}

/**
 * Figure: open sites marked for trucks by the year their record says they
 * opened, heavy-duty stacked under medium-duty, with the most recent years
 * measured off by a dimension line.
 */
export function YearColumns({ growth }: { growth: Growth }) {
  const { buckets } = growth;
  const totals = buckets.map((bucket) => bucket.HD + bucket.MD);
  const ticks = niceTicks(Math.max(...totals, 1));
  const top = ticks.at(-1)!;
  const peak = totals.indexOf(Math.max(...totals));
  const latest = buckets.length - 1;
  const labelled = new Set([peak, latest]);
  const recentStart = buckets.findIndex((bucket) => bucket.from >= growth.recent.since);
  const recentBands = recentStart === -1 ? 0 : buckets.length - recentStart;
  const h = (value: number) => `${(value / top) * 100}%`;

  return (
    <div aria-hidden>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)]">
        <div className="relative h-60">
          {ticks.map((value) => (
            <span
              key={value}
              className="note num absolute right-2 translate-y-1/2 text-ink-3"
              style={{ bottom: h(value) }}
            >
              {formatNumber(value)}
            </span>
          ))}
        </div>
        <div className="relative h-60 border-b border-line-strong">
          {ticks.slice(1).map((value) => (
            <span
              key={value}
              className="absolute inset-x-0 border-t border-line"
              style={{ bottom: h(value) }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {buckets.map((bucket, index) => {
              const total = bucket.HD + bucket.MD;
              return (
                <div
                  key={bucket.key}
                  className="group relative h-full flex-1 transition-colors hover:bg-ink/[0.04]"
                  data-tip={bucketTip(bucket, growth)}
                >
                  <div className="absolute inset-x-0 bottom-0 mx-auto h-full w-[min(1.5rem,55%)]">
                    {bucket.HD > 0 ? (
                      <span className="absolute inset-x-0 bottom-0 bg-hd" style={{ height: h(bucket.HD) }} />
                    ) : null}
                    {bucket.MD > 0 ? (
                      <span
                        className="absolute inset-x-0 bg-md"
                        style={{
                          bottom: bucket.HD > 0 ? `calc(${h(bucket.HD)} + 2px)` : 0,
                          height: h(bucket.MD),
                        }}
                      />
                    ) : null}
                    {labelled.has(index) && total > 0 ? (
                      <span
                        className="note num absolute left-1/2 -translate-x-1/2 pb-1.5 text-ink"
                        style={{ bottom: bucket.HD > 0 ? `calc(${h(total)} + 2px)` : h(total) }}
                      >
                        {formatNumber(total)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div />
        <div className="flex">
          {buckets.map((bucket, index) => (
            <div key={bucket.key} className="note num flex-1 pt-2 text-center text-ink-3">
              <span className="max-sm:hidden">
                {bucket.from === bucket.to ? bucket.label : `${bucket.from}–${String(bucket.to).slice(2)}`}
              </span>
              <span className="sm:hidden">
                {bucket.from === bucket.to
                  ? `’${String(bucket.from).slice(2)}`
                  : `’${String(bucket.from).slice(2)}–${String(bucket.to).slice(2)}`}
              </span>
              {index === latest ? (
                <span className="block text-ink-3 max-sm:hidden">to {shortDate(growth.through)}</span>
              ) : null}
            </div>
          ))}
        </div>
        <div />
        {recentBands > 0 ? (
          <div className="relative mt-4 h-8">
            <Dimension
              className="absolute top-0"
              style={{
                left: `calc(${(recentStart / buckets.length) * 100}% + 4px)`,
                width: `calc(${(recentBands / buckets.length) * 100}% - 8px)`,
              }}
              label={`${formatNumber(growth.recent.count)} since ${growth.recent.since}`}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The figure's data as a table, for the table view and for screen readers. */
export function YearTable({ growth }: { growth: Growth }) {
  return (
    <table className="w-full border-collapse text-left text-[0.9375rem]">
      <caption className="sr-only">Open sites marked for trucks, by the year they opened</caption>
      <thead>
        <tr className="note border-b border-line-strong text-ink-3">
          <th scope="col" className="py-2 pr-3 font-normal">
            Opened
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-normal">
            Heavy-duty
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-normal">
            Medium-duty
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-normal">
            All fast charging
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Share for trucks
          </th>
        </tr>
      </thead>
      <tbody>
        {growth.buckets.map((bucket) => (
          <tr key={bucket.key} className="border-b border-line transition-colors hover:bg-panel">
            <th scope="row" className="num py-2 pr-3 font-normal">
              {bucket.from === bucket.to ? bucket.label : `${bucket.from} to ${bucket.to}`}
              {bucket.to === growth.latestYear ? (
                <span className="text-ink-2"> (to {formatDate(growth.through)})</span>
              ) : null}
            </th>
            <td className="num py-2 pr-3 text-right">{formatNumber(bucket.HD)}</td>
            <td className="num py-2 pr-3 text-right">{formatNumber(bucket.MD)}</td>
            <td className="num py-2 pr-3 text-right text-ink-2">{formatNumber(bucket.all)}</td>
            <td className="num py-2 text-right text-ink-2">
              {formatShare(bucket.HD + bucket.MD, bucket.all)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
