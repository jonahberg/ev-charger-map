import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import type { FederalLabel } from "@/lib/hubs/federal";
import { federalTone } from "@/lib/hubs/filter";
import { FEDERAL_TONE_CLASS } from "./hub-table";
import { AFDC_NEW_STATION_URL, afdcChangeUrl, afdcStationUrl, federalRecordLine } from "./hub-words";

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

/**
 * What federal station records say about a hub: the label, what each reviewed
 * record says, and links to the record and to the locator's correction forms.
 * Unreviewed records nearby are shown only as a possible match.
 */
export function HubFederal({ label }: { label: FederalLabel | null }) {
  if (!label) return <p className="text-ink-2">Not yet checked.</p>;
  const reviewed = label.federalPorts !== null;

  return (
    <div className="flex flex-col gap-3">
      <p className={cx("text-lg font-semibold", FEDERAL_TONE_CLASS[federalTone(label.kind)])}>
        {label.label}
        {label.detail ? <span className="font-normal text-ink-2">. {label.detail}.</span> : null}
      </p>

      {reviewed ? (
        <ul className="flex flex-col gap-3">
          {label.records.map((record) => (
            <li key={record.id}>
              <p>{federalRecordLine(record)}</p>
              <p className="note mt-1 flex flex-wrap gap-x-4">
                <a href={afdcStationUrl(record.id)} className={LINK}>
                  Federal locator entry
                </a>
                {label.kind !== "matches" ? (
                  <a href={afdcChangeUrl(record.id)} className={LINK}>
                    Report a change
                  </a>
                ) : null}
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
