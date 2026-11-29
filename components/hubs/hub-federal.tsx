import { Fragment, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import type { FederalLabel } from "@/lib/hubs/federal";
import { groupRecords, numbersIn, recordChargers, type FederalDetail } from "@/lib/hubs/federal-detail";
import { federalTone } from "@/lib/hubs/filter";
import { FEDERAL_TONE_CLASS } from "./hub-table";
import {
  AFDC_NEW_STATION_URL,
  afdcChangeUrl,
  afdcStationUrl,
  federalRecordLine,
  portWords,
  type Term,
} from "./hub-words";
import { termWord } from "./term";

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

const PLUG_TERM: Partial<Record<string, Term>> = { CCS: "ccs", MCS: "mcs" };

/** "6 MCS at 1.2 MW, 25 CCS at 240 kW", or "1 port with CCS at 40 kW and CHAdeMO at 40 kW". */
function chargerWords(detail: FederalDetail, said: ReadonlySet<number>, linked: Set<Term>): ReactNode {
  const { ports, plugs } = recordChargers(detail, said);
  const plug = (index: number) => {
    const part = plugs[index];
    const name = termWord(PLUG_TERM[part.connector] ?? null, linked, part.connector);
    return (
      <>
        {part.count === null ? null : `${formatNumber(part.count)} `}
        {name}
        {part.kw ? ` at ${formatPower(part.kw)}` : ""}
      </>
    );
  };
  if (ports !== null && plugs.length === 0) return `${portWords(ports)}, plugs not given.`;
  if (plugs.length === 0) return null;
  const join = ports === null ? ", " : " and ";
  const list = plugs.map((_, index) => (
    <Fragment key={index}>
      {index > 0 ? join : null}
      {plug(index)}
    </Fragment>
  ));
  return (
    <>
      {ports === null ? null : `${portWords(ports)} with `}
      {list}.
    </>
  );
}

/**
 * What federal station records say about a hub: the label, and in full what
 * each reviewed record says (status, the date a planned one expects, vehicle
 * class, chargers by plug and power), with links to the record and to the
 * locator's correction forms. Each number is said once. Unreviewed records
 * nearby are shown only as a possible match. `skip` holds the method-page
 * words the page has linked already.
 */
export function HubFederal({
  label,
  details,
  skip,
}: {
  label: FederalLabel | null;
  details: FederalDetail[];
  skip: ReadonlySet<Term>;
}) {
  if (!label) return <p className="text-ink-2">Not yet checked.</p>;
  const reviewed = label.federalPorts !== null;
  const said = numbersIn(label.detail);
  const linked = new Set(skip);
  const groups = reviewed ? groupRecords(details) : [];
  // A count of identical records is said only when there is more than one.
  const lines = groups.map((group) => ({
    group,
    chargers: chargerWords(
      group.detail,
      groups.length === 1 && group.ids.length === 1 ? said : new Set(),
      linked,
    ),
  }));

  return (
    <div className="flex flex-col gap-3">
      <p className={cx("text-lg font-semibold", FEDERAL_TONE_CLASS[federalTone(label.kind)])}>
        {label.label}
        {label.detail ? <span className="note block font-normal">{label.detail}</span> : null}
      </p>

      {lines.length ? (
        <ul className="flex flex-col gap-3">
          {lines.map(({ group, chargers }) => (
            <li key={group.ids.join("-")}>
              <p>
                {group.ids.length > 1 ? `${plural(group.ids.length, "record")}, each: ` : null}
                {federalRecordLine(group.detail)}
              </p>
              {chargers ? <p className="mt-0.5 text-ink-2">{chargers}</p> : null}
              <p className="note mt-1 flex flex-wrap gap-x-4">
                {group.ids.map((id) => (
                  <Fragment key={id}>
                    <a href={afdcStationUrl(id)} className={LINK}>
                      {group.ids.length > 1 ? `Record ${id}` : "Federal locator entry"}
                    </a>
                    {label.kind !== "matches" && group.ids.length === 1 ? (
                      <a href={afdcChangeUrl(id)} className={LINK}>
                        Report a change
                      </a>
                    ) : null}
                  </Fragment>
                ))}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {label.kind === "missing" ? (
        <p className="note">
          <a href={AFDC_NEW_STATION_URL} className={LINK}>
            Tell the locator it is missing
          </a>
        </p>
      ) : null}

      {label.kind === "possible-match" && label.records[0] ? (
        <p className="text-ink-2">
          An unreviewed record lies{" "}
          {label.records[0].meters !== null ? `${formatNumber(label.records[0].meters)} m` : "nearby"} away.{" "}
          <a href={afdcStationUrl(label.records[0].id)} className={LINK}>
            See it
          </a>
        </p>
      ) : null}
    </div>
  );
}
