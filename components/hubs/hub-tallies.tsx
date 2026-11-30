import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { Card, CardTitle } from "@/components/page";
import { LampGrid } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { plural } from "@/lib/format";
import { byOperator, byYear, tallyText, type TallyRow } from "@/lib/hubs/tally";
import type { BoardRow } from "./board-types";

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

/** One dot per hub: amber when its operator confirms it, gray when it rests on the press. */
function Dots({ row }: { row: TallyRow }) {
  return (
    <LampGrid
      className="gap-y-1"
      segments={[
        { count: row.confirmed, color: "var(--hd)" },
        { count: row.reported, color: "var(--ink-3)" },
      ]}
    />
  );
}

function Block({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <Card className="flex flex-col p-5">
      <CardTitle title={title} as="h2" />
      <div className="mt-3">{children}</div>
      {note ? <p className="note mt-auto pt-4">{note}</p> : null}
    </Card>
  );
}

const ROW = "grid items-center gap-x-3 py-1.5";

/**
 * Open hubs by operator, one row per operator and one dot per hub. A row is a
 * link that sets the operator filter; `onPick` lets the page change its URL in
 * place instead of navigating.
 */
export function OperatorTally({
  rows,
  current,
  hrefFor,
  onPick,
}: {
  /** The open hubs in the view's state and place. */
  rows: readonly BoardRow[];
  current: string | null;
  hrefFor: (operator: string) => string;
  onPick: (operator: string) => void;
}) {
  const tally = byOperator(rows);
  const anyReported = tally.some((row) => row.reported > 0);
  const pick = (operator: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onPick(operator);
  };

  return (
    <Block
      title="Open hubs by operator"
      note={
        anyReported ? (
          <>
            Gray dots are{" "}
            <Link href="/method#reported" className={LINK}>
              reported
            </Link>
            , not confirmed by their operators or hosts.
          </>
        ) : null
      }
    >
      {tally.length ? (
        <ul>
          {tally.map((row) => {
            const chosen = current !== null && current.toLowerCase() === row.label.toLowerCase();
            return (
              <li key={row.key}>
                <a
                  href={hrefFor(row.label)}
                  onClick={pick(row.label)}
                  aria-current={chosen ? "true" : undefined}
                  className={cx(
                    ROW,
                    "group -mx-2 grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] px-2 hover:bg-line/60",
                    chosen && "bg-line/60",
                  )}
                >
                  <span
                    className={cx(
                      "truncate underline decoration-transparent underline-offset-[0.2em] group-hover:decoration-ink",
                      chosen && "font-semibold",
                    )}
                  >
                    {row.label}
                  </span>
                  <Dots row={row} />
                  <span className="num text-right text-ink-2">{tallyText(row)}</span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-2">No hub here is open yet.</p>
      )}
    </Block>
  );
}

/** Open hubs by the year they opened, one dot per hub; hubs with no date are counted in one line. */
export function YearTally({ rows }: { rows: readonly BoardRow[] }) {
  const { years, undated } = byYear(rows);
  return (
    <Block
      title="Opened by year"
      note={undated ? `${plural(undated, "open hub gives", "open hubs give")} no opening date.` : null}
    >
      {years.length ? (
        <ul>
          {years.map((row) => (
            <li key={row.key} className={cx(ROW, "grid-cols-[3rem_minmax(0,1fr)_auto]")}>
              <span className="num text-ink-2">{row.label}</span>
              <Dots row={row} />
              <span className="num text-right text-ink-2">{tallyText(row)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-2">
          {rows.length ? "No source gives an opening date." : "No hub here is open yet."}
        </p>
      )}
    </Block>
  );
}
