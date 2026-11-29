import type { Growth, YearBucket } from "@/lib/data/overview";
import { formatShare } from "@/lib/data/overview";
import { LampStack } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { formatDate, formatNumber } from "@/lib/format";
import { tip } from "./tip";

/** Column width: three lamps across on a phone, five from `sm` up. */
const COLUMN = "w-[30px] sm:w-[50px]";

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
 * Open sites marked for trucks by the year their record says they opened, one
 * lamp per site: heavy-duty in amber at the foot of each column, medium-duty
 * in blue above. Each column carries its count, its year and its heavy-duty
 * count as text.
 */
export function YearColumns({ growth }: { growth: Growth }) {
  const { buckets } = growth;
  return (
    <div aria-hidden>
      <div className="flex min-h-40 items-end justify-between gap-1 border-b border-line-strong pb-1">
        {buckets.map((bucket) => (
          <div
            key={bucket.key}
            className="flex flex-col items-center gap-2"
            data-tip={bucketTip(bucket, growth)}
          >
            <span className="num text-sm font-medium sm:text-[0.9375rem]">
              {formatNumber(bucket.HD + bucket.MD)}
            </span>
            <LampStack
              className={COLUMN}
              segments={[
                { count: bucket.HD, color: "var(--hd)", glow: true },
                { count: bucket.MD, color: "var(--md)" },
              ]}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between gap-1 pt-2">
        {buckets.map((bucket, index) => (
          <div key={bucket.key} className={cx("num shrink-0 text-center", COLUMN)}>
            <span className="block text-sm max-sm:hidden">
              {bucket.from === bucket.to ? bucket.label : `${bucket.from}–${String(bucket.to).slice(2)}`}
            </span>
            <span className="-mx-2 block text-[0.6875rem] whitespace-nowrap sm:hidden">
              {bucket.from === bucket.to
                ? `’${String(bucket.from).slice(2)}`
                : `’${String(bucket.from).slice(2)}–${String(bucket.to).slice(2)}`}
            </span>
            <span className={cx("note block whitespace-nowrap", bucket.HD > 0 && "text-hd")}>
              {bucket.HD > 0 ? (
                <>
                  {bucket.HD}
                  <span className="max-sm:hidden"> heavy</span>
                </>
              ) : (
                " "
              )}
            </span>
            {index === buckets.length - 1 ? (
              <span className="note block whitespace-nowrap max-sm:hidden">
                to {formatDate(growth.through).replace(/, \d{4}$/, "")}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The figure's data as a table, for the table view and for screen readers. */
export function YearTable({ growth }: { growth: Growth }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <caption className="sr-only">Open sites marked for trucks, by the year they opened</caption>
        <thead>
          <tr className="note border-y border-line-strong">
            <th scope="col" className="py-2.5 pr-3 pl-5 font-normal">
              Opened
            </th>
            <th scope="col" className="py-2.5 pr-3 text-right font-normal">
              Heavy-duty
            </th>
            <th scope="col" className="py-2.5 pr-3 text-right font-normal">
              Medium-duty
            </th>
            <th scope="col" className="py-2.5 pr-3 text-right font-normal">
              All fast charging
            </th>
            <th scope="col" className="py-2.5 pr-5 text-right font-normal">
              Share for trucks
            </th>
          </tr>
        </thead>
        <tbody>
          {growth.buckets.map((bucket) => (
            <tr key={bucket.key} className="border-b border-line last:border-b-0">
              <th scope="row" className="num py-2.5 pr-3 pl-5 font-normal">
                {bucket.from === bucket.to ? bucket.label : `${bucket.from} to ${bucket.to}`}
                {bucket.to === growth.latestYear ? (
                  <span className="text-ink-2"> (to {formatDate(growth.through)})</span>
                ) : null}
              </th>
              <td className="num py-2.5 pr-3 text-right">{formatNumber(bucket.HD)}</td>
              <td className="num py-2.5 pr-3 text-right">{formatNumber(bucket.MD)}</td>
              <td className="num py-2.5 pr-3 text-right text-ink-2">{formatNumber(bucket.all)}</td>
              <td className="num py-2.5 pr-5 text-right text-ink-2">
                {formatShare(bucket.HD + bucket.MD, bucket.all)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
