import { LampGrid } from "@/components/ui/lamps";
import type { Hub } from "@/lib/hubs/types";
import { chargerLine, isMegawatt, pullThroughText } from "./hub-words";

/**
 * A hub's chargers: one lamp per charger, a row of lamps for each kind, with
 * the count and power beside them as text. Megawatt chargers are blue and
 * named; a hub not open yet has hollow lamps.
 */
export function HubChargers({ hub }: { hub: Hub }) {
  const hollow = hub.status !== "open";
  const pullThrough = pullThroughText(hub.pullThrough);

  return (
    <div className="flex flex-col gap-4">
      {hub.chargers.length === 0 ? (
        <p className="text-ink-2">No source states its chargers.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {hub.chargers.map((entry, index) => {
            const megawatt = isMegawatt(entry);
            return (
              <li key={index}>
                <p className="flex flex-wrap items-baseline gap-x-2.5">
                  <span className="font-medium">{chargerLine(entry)}</span>
                  {megawatt ? <span className="note text-md">Megawatt</span> : null}
                </p>
                {entry.count ? (
                  <LampGrid
                    className="mt-2 max-w-[30rem]"
                    segments={[{ count: entry.count, color: megawatt ? "var(--md)" : "var(--ink)", hollow }]}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {pullThrough || hub.trailerNote ? (
        <p className="text-ink-2">
          {[pullThrough ? `${pullThrough}.` : null, hub.trailerNote].filter(Boolean).join(" ")}
        </p>
      ) : null}
    </div>
  );
}
