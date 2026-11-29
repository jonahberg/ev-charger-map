import type { ReactNode } from "react";
import { LampGrid } from "@/components/ui/lamps";
import type { Hub } from "@/lib/hubs/types";
import { chargerParts, isMegawatt, pullThroughText, type Term } from "./hub-words";
import { termWord } from "./term";

/** The method-page words the chargers card uses, so later blocks on the page leave them plain. */
export function chargerTerms(hub: Pick<Hub, "chargers" | "pullThrough">): Set<Term> {
  const terms = new Set<Term>();
  for (const entry of hub.chargers) {
    const term = chargerParts(entry).term;
    if (term) terms.add(term);
    if (isMegawatt(entry)) terms.add("megawatt");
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
 * named; a hub not open yet has hollow lamps. CCS, MCS, megawatt and
 * pull-through link to the method page where they first appear.
 */
export function HubChargers({ hub }: { hub: Hub }) {
  const hollow = hub.status !== "open";
  const pullThrough = pullThroughText(hub.pullThrough);
  const linked = new Set<Term>();

  const lines = hub.chargers.map((entry, index) => {
    const megawatt = isMegawatt(entry);
    const parts = chargerParts(entry);
    const noun = termWord(parts.term, linked, parts.noun);
    const words =
      parts.count === null ? (
        <>
          {capitalized(noun, parts.noun)}
          {parts.power}, count not stated
        </>
      ) : (
        <>
          {parts.count} {noun}
          {parts.power}
        </>
      );
    const tag = megawatt ? termWord("megawatt", linked, "Megawatt") : null;
    return { entry, index, megawatt, words, tag };
  });
  const pullWords = pullThrough ? pullThroughWords(`${pullThrough}.`, linked) : null;

  return (
    <div className="flex flex-col gap-4">
      {lines.length === 0 ? (
        <p className="text-ink-2">No source states its chargers.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {lines.map(({ entry, index, megawatt, words, tag }) => (
            <li key={index}>
              <p className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="font-medium">{words}</span>
                {tag ? <span className="note text-md">{tag}</span> : null}
              </p>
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
