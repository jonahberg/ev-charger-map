import { formatNumber } from "@/lib/format";

/** Round amounts a lamp may stand for, smallest first. */
const UNITS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];

/**
 * Lamps drawn for a value when one lamp stands for `unit` of it: rounded to
 * the nearest lamp, and never zero for a value above zero, so a small count
 * still shows.
 */
export function lampsFor(value: number, unit: number): number {
  if (value <= 0 || unit <= 0) return 0;
  return Math.max(1, Math.round(value / unit));
}

/**
 * The smallest round unit that draws `max` in at most `room` lamps, so the
 * longest row of a chart fits its space. One lamp is one thing whenever that
 * fits, which keeps counts exact.
 */
export function lampUnit(max: number, room: number): number {
  for (const unit of UNITS) {
    if (lampsFor(max, unit) <= room) return unit;
  }
  return Math.ceil(max / Math.max(1, room));
}

/** "One lamp is one site." or "One lamp is 10 ports." */
export function lampUnitNote(unit: number, one: string, many = `${one}s`): string {
  return unit === 1 ? `One lamp is one ${one}.` : `One lamp is ${formatNumber(unit)} ${many}.`;
}

/**
 * The unit and, when a lamp stands for more than one, how the lamps round, so
 * a reader knows a single lamp can stand for less than its unit.
 */
export function lampScaleNote(unit: number, one: string, many = `${one}s`): string {
  const base = lampUnitNote(unit, one, many);
  if (unit === 1) return base;
  return `${base} Each count rounds to the nearest lamp, and any count above zero shows at least one; the numbers beside the lamps are exact.`;
}
