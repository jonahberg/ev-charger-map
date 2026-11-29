const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const integer = new Intl.NumberFormat("en-US");

export function formatNumber(value: number): string {
  return integer.format(value);
}

/** "2026-11-27" -> "Nov 27, 2026". Works on the date string, so no time zone can shift it. */
export function formatDate(iso: string, style: "short" | "long" = "short"): string {
  const [year, month, day] = iso.split("-").map(Number);
  const names = style === "long" ? LONG_MONTHS : MONTHS;
  return `${names[month - 1]} ${day}, ${year}`;
}

/** "2024-04-15" -> "April 15, 2024", "2024-05" -> "May 2024", "2026" -> "2026". */
export function formatPartialDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!month) return String(year);
  if (!day) return `${LONG_MONTHS[month - 1]} ${year}`;
  return `${LONG_MONTHS[month - 1]} ${day}, ${year}`;
}

/** 1200 -> "1.2 MW", 360 -> "360 kW", 0 -> "Not reported". */
export function formatPower(kw: number): string {
  if (!kw) return "Not reported";
  if (kw >= 1000) return `${(kw / 1000).toFixed(kw % 1000 === 0 ? 0 : 1)} MW`;
  return `${integer.format(kw)} kW`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${integer.format(count)} ${count === 1 ? one : many}`;
}
