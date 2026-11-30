import type { ReactNode } from "react";
import { termsIn, withTerms } from "@/components/shell/term";
import { LampGrid } from "@/components/ui/lamps";
import { isTeslaOnly, mergeChargers } from "@/lib/hubs/chargers";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";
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
    const term = chargerParts(entry).term;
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
  const narrower = hub.access !== "maker-network";
  const lines = mergeChargers(hub.chargers).map((entry, index) => {
    const megawatt = isMegawatt(entry);
    const parts = chargerParts(entry);
    const noun = termWord(parts.term, linked, parts.noun);
    const only = narrower && isTeslaOnly(hub, entry) ? `, ${ACCESS_LABEL["maker-network"]}` : "";
    const words =
      parts.count === null ? (
        <>
          {capitalized(noun, parts.noun)}
          {parts.power}, count not stated{only}
        </>
      ) : (
        <>
          {parts.count} {noun}
          {parts.power}
          {only}
        </>
      );
    return { entry, index, megawatt, words };
  });
  const pullWords = pullThrough ? pullThroughWords(`${pullThrough}.`, linked) : null;

  return (
    <div className="flex flex-col gap-4">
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
          <p className="text-ink-2">No source states its chargers.</p>
        )
      ) : (
        <ul className="flex flex-col gap-4">
          {lines.map(({ entry, index, megawatt, words }) => (
            <li key={index}>
              <p className="font-medium">{words}</p>
              {entry.count ? (
                <LampGrid
                  className="mt-2 max-w-[30rem]"
                  segments={[{ count: entry.count, color: megawatt ? "var(--md)" : "var(--ink)", hollow }]}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {pullWords || hub.trailerNote ? (
        <p className="text-ink-2">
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
