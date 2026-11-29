import { LampGrid } from "@/components/ui/lamps";

/**
 * One lamp per fast port at a site: megawatt (MCS) ports first and bright,
 * every other fast port in gray. Hollow when the site is planned, so its
 * ports are not yet built.
 */
export function PortStrip({ mcs, other, planned }: { mcs: number; other: number; planned: boolean }) {
  return (
    <LampGrid
      segments={[
        { count: mcs, color: "var(--ink)", hollow: planned },
        { count: other, color: "var(--ink-3)", hollow: planned },
      ]}
    />
  );
}
