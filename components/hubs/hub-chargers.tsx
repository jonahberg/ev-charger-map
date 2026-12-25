import type { ReactNode } from "react";
import { Term as GlossaryTerm, termsIn, withTerms } from "@/components/shell/term";
import { LampGrid } from "@/components/ui/lamps";
import { isTeslaOnly, mergeChargers } from "@/lib/hubs/chargers";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";
import { sharedMcsPower } from "@/lib/hubs/filter";
import { chargerTotal } from "@/lib/hubs/stats";
import { formatNumber, formatPower } from "@/lib/format";
import { ACCESS_LABEL } from "@/lib/hubs/labels";
import type { Hub } from "@/lib/hubs/types";
import { chargerParts, isMegawatt, pullThroughText, type Term } from "./hub-words";
import { termWord } from "./term";

/**
 * The method-page words the chargers card uses, so later blocks on the page
 * leave them plain. `record` is the federal record's chargers when the card
 * shows them.
 */
export function chargerTerms(
  hub: Pick<Hub, "chargers" | "pullThrough">,
  record: string | null = null,
): Set<string> {
  const terms = new Set<string>(record ? termsIn(record) : []);
  for (const entry of hub.chargers) {
    const term = entry.connector === "Megacharger" ? "megacharger" : chargerParts(entry).term;
    if (term) terms.add(term);
  }
  if (pullThroughText(hub.pullThrough)) terms.add("pull-through");
  return terms;
}

/** "12 pull-through lanes" with "pull-through" linked the first time. */
function pullThroughWords(text: string, linked: Set<Term>): ReactNode {
  const at = text.toLowerCase().indexOf("pull-through");
  if (at < 0) return text;
  const word = text.slice(at, at + "pull-through".length);
  return (
    <>
      {text.slice(0, at)}
      {termWord("pull-through", linked, word)}
      {text.slice(at + word.length)}
    </>
  );
}

/**
 * A hub's chargers: one lamp per charger, a row of lamps for each kind, with
 * the count and power beside them as text. Megawatt chargers are blue and
 * named by their plug; a hub not open yet has hollow lamps. CCS, MCS and
 * pull-through link to the method page where they first appear.
 *
 * When no source states its chargers, `record` holds what the reviewed
 * federal record of a hub not open yet lists (see federalFallback), in words
 * and as a count of ports, shown marked as the record's.
 */
export function HubChargers({
  hub,
  record = null,
}: {
  hub: Hub;
  record?: { words: string; count: number } | null;
}) {
  const hollow = hub.status !== "open";
  const pullThrough = pullThroughText(hub.pullThrough);
  const linked = new Set<Term>();

  // A Megacharger at a hub open to other trucks is for the Tesla Semi only, and says so. Entries with the
  // same plug and power read as one line.
  const merged = mergeChargers(hub.chargers);
  const shared = sharedMcsPower(hub);
  const { total, partial } = chargerTotal(hub);
  const showTotal =
    !partial &&
    merged.some((entry) => entry.connector !== null) &&
    merged.some((entry) => entry.connector === null);
  const firstMegacharger = merged.findIndex((entry) => entry.connector === "Megacharger");
  const narrower = hub.access !== "maker-network";
  const lines = merged.map((entry, index) => {
    const megawatt = isMegawatt(entry);
    const parts = chargerParts(entry);
    const noun =
      index === firstMegacharger ? (
        <GlossaryTerm id="megacharger">{parts.noun}</GlossaryTerm>
      ) : (
        termWord(parts.term, linked, parts.noun)
      );
    const only = narrower && isTeslaOnly(hub, entry) ? `, ${ACCESS_LABEL["maker-network"]}` : "";
    const words =
      parts.count === null ? (
        <>
          {capitalized(noun, parts.noun)}
          {parts.power}, count not stated{only}
        </>
      ) : (
        <>
          {showTotal && entry.connector === null ? "other " : null}
          {noun}
          {shared && entry.connector === "MCS"
            ? ` chargers sharing one ${formatPower(shared)} power unit`
            : parts.power}
          {only}
        </>
      );
    return { entry, index, megawatt, words, count: parts.count };
  });
  const pullWords = pullThrough ? pullThroughWords(`${pullThrough}.`, linked) : null;

  return (
    <div className="flex flex-col gap-4">
      {showTotal ? <p className="text-xl font-medium">{formatNumber(total)} chargers total</p> : null}
      {lines.length === 0 ? (
        record ? (
          <div>
            <p className="font-medium">
              <span className="font-normal text-ink-2">{FEDERAL_MARK}:</span>{" "}
              {withTerms(record.words, new Set())}
            </p>
            {record.count > 0 ? (
              <LampGrid
                className="mt-2 max-w-[30rem]"
                segments={[{ count: record.count, color: "var(--ink)", hollow }]}
              />
            ) : null}
          </div>
        ) : (
          <p className="text-ink-2">Charger details not stated.</p>
        )
      ) : (
        <ul className="flex flex-col gap-4">
          {lines.map(({ entry, index, megawatt, words, count }) => (
            <li key={index} className="flex items-start gap-3">
              {count !== null ? (
                <span className="readout min-w-[2ch] text-right text-[2.125rem]">{count} </span>
              ) : null}
              <div className="min-w-0">
                <p className="font-medium">{words}</p>
                {entry.count ? (
                  <LampGrid
                    className="mt-1 max-w-[30rem]"
                    segments={[{ count: entry.count, color: megawatt ? "var(--md)" : "var(--ink)", hollow }]}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {pullWords || hub.trailerNote ? (
        <p className="border-t border-line pt-3 text-ink-2">
          {pullWords}
          {pullWords && hub.trailerNote ? " " : null}
          {hub.trailerNote}
        </p>
      ) : null}
    </div>
  );
}

/** A noun at the start of a line starts with a capital: "Megachargers at 750 kW, count not stated". */
function capitalized(node: ReactNode, text: string): ReactNode {
  if (node !== text) return node;
  return text[0].toUpperCase() + text.slice(1);
}
