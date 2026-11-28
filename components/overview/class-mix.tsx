import { Figure, Legend } from "@/components/charts/figure";
import { LampGrid, LampTrack } from "@/components/ui/lamps";
import { VEHICLE_CLASS_DETAIL } from "@/lib/data/labels";
import { formatShare, mixHeading, type Overview } from "@/lib/data/overview";
import { formatNumber } from "@/lib/format";
import { lampsFor } from "@/lib/lamp-scale";

/** Lamps in each share track; each stands for the same number of sites. */
const SHARE_LAMPS = 30;

/** The vehicle class field: what it says for every open site, and the truck sites drawn one by one. */
export function ClassMix({ overview }: { overview: Overview }) {
  const { mix } = overview;
  const trucks = mix.HD + mix.MD;
  const perLamp = Math.max(1, Math.round(mix.total / SHARE_LAMPS));
  const rows = [
    { key: "none", label: "Not reported", count: mix.none, color: "var(--ink-3)" },
    { key: "LD", label: "Light-duty only", count: mix.LD, color: "var(--ink)" },
    { key: "MD", label: "Medium-duty", count: mix.MD, color: "var(--md)" },
    { key: "HD", label: "Heavy-duty", count: mix.HD, color: "var(--hd)" },
  ] as const;
  const roundedUp = rows.some((row) => row.count > 0 && row.count / perLamp < 0.5);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Figure
        id="vehicle-class"
        title={mixHeading(mix)}
        description="The largest vehicle each open public fast-charging site can take, according to its federal record."
        note={`One lamp is about ${formatNumber(perLamp)} sites.${roundedUp ? " A row under half a lamp still shows one." : ""}`}
        bodyClassName="flex flex-col"
      >
        <ul className="flex flex-col gap-4">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0">
                  <span className="font-medium">{row.label}</span>
                  <span className="text-sm text-ink-2 max-sm:block sm:ml-2">
                    {VEHICLE_CLASS_DETAIL[row.key]}
                  </span>
                </span>
                <span className="num shrink-0">
                  {formatNumber(row.count)}{" "}
                  <span className="inline-block w-[3.25rem] text-right text-ink-2">
                    {formatShare(row.count, mix.total)}
                  </span>
                </span>
              </div>
              <div className="mt-2">
                <LampTrack
                  total={SHARE_LAMPS}
                  lit={lampsFor(row.count, perLamp)}
                  color={row.color}
                  glow={row.key === "HD"}
                />
              </div>
            </li>
          ))}
        </ul>
        {mix.none > 0 ? (
          <div className="mt-auto pt-7">
            <p className="border-l-2 border-hd pl-4 text-[1.0625rem] leading-snug">
              A blank class means not reported, not cars only, so every truck count on this site is a floor.
            </p>
          </div>
        ) : null}
      </Figure>

      <Figure
        title={`${formatNumber(trucks)} open sites marked for trucks`}
        description={`Federal records say a medium-duty truck can reach ${formatNumber(trucks)} open sites, ${formatShare(trucks, mix.total)} of ${formatNumber(mix.total)}, and a heavy-duty truck ${formatNumber(mix.HD)} of them.`}
        legend={
          <Legend
            items={[
              { kind: "hd", label: `Heavy-duty, ${formatNumber(mix.HD)}` },
              { kind: "md", label: `Medium-duty, ${formatNumber(mix.MD)}` },
            ]}
          />
        }
        note="One lamp is one site."
        bodyClassName="flex flex-col"
      >
        <div
          role="img"
          aria-label={`${formatNumber(mix.HD)} heavy-duty and ${formatNumber(mix.MD)} medium-duty open sites, one lamp each.`}
        >
          <LampGrid
            segments={[
              { count: mix.HD, color: "var(--hd)", glow: true },
              { count: mix.MD, color: "var(--md)" },
            ]}
          />
        </div>
        <div className="mt-auto space-y-3 pt-6 text-ink-2">
          <p>
            AFDC defines the class as the largest vehicle that &ldquo;can physically access&rdquo; the site and
            says it &ldquo;does not take into account station capacity or other considerations&rdquo;. Real
            truck hubs carry the tag, and so do some small chargers at gas stations, so every table here shows
            each site&rsquo;s power and ports beside it. AFDC moved Class 6 from heavy- to medium-duty in
            October 2024.
          </p>
          <p>
            These are open public sites. {formatNumber(overview.plannedAll)} more are planned and{" "}
            {formatNumber(overview.unavailableAll)} are temporarily unavailable. The data also lists{" "}
            {formatNumber(overview.privateSites)} private sites, such as fleet depots. Federal records miss many
            of those, so they stay out of every public count here.
          </p>
        </div>
      </Figure>
    </div>
  );
}
