/**
 * Pure derivations for the per-site pages and the methodology page. Nothing
 * here reads the dataset itself; callers pass stations in, so every figure can
 * be tested and every number on a page is computed, never typed.
 */
import { STATE_NAMES } from "./labels";
import { countByClass, hasMegawatt, type ClassCounts } from "./stats";
import type { Dataset, Station } from "./types";
import { formatDate, formatNumber, formatPower, plural } from "../format";

/** A site id from a URL segment: digits only, no leading zero. Anything else is not a site. */
export function parseSiteId(raw: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

/** AFDC's funding program codes, named as AFDC names them. */
export const FUNDING_LABEL: Record<string, string> = {
  NEVI: "National Electric Vehicle Infrastructure (NEVI) Formula Program",
  CFI: "Charging and Fueling Infrastructure (CFI) Discretionary Grant Program",
  "EVC-RAA": "Electric Vehicle Charger Reliability and Accessibility Accelerator (EVC-RAA)",
};

export function fundingName(code: string): string {
  return FUNDING_LABEL[code] ?? code;
}

/** The 50 states and the District of Columbia. */
export const FIFTY_STATES_AND_DC: ReadonlySet<string> = new Set(
  Object.keys(STATE_NAMES).filter((code) => code !== "PR"),
);

/** The median of a list; for an even count, the lower of the two middle values, so it is always a real value. */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

/** Whole months from one ISO date to a later one, counting a month only once its day is reached. */
export function monthsBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

function daysBetween(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** "2 years and 5 months", "3 months", "12 days". Expects `from` on or before `to`. */
export function describeAge(from: string, to: string): string {
  const months = monthsBetween(from, to);
  if (months < 1) {
    const days = Math.max(0, daysBetween(from, to));
    return plural(days, "day");
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return plural(rest, "month");
  if (rest === 0) return plural(years, "year");
  return `${plural(years, "year")} and ${plural(rest, "month")}`;
}

export interface Comparison {
  lower: number;
  equal: number;
  higher: number;
}

export function compare(value: number, others: readonly number[]): Comparison {
  let lower = 0;
  let higher = 0;
  for (const other of others) {
    if (other < value) lower += 1;
    else if (other > value) higher += 1;
  }
  return { lower, equal: others.length - lower - higher, higher };
}

/**
 * How one value sits among the others, in words: "more ports than 27 of the
 * other 28", "the most ports, shared with 2 others", "fewer ports than any other".
 */
export function relation(
  { lower, equal, higher }: Comparison,
  words: { more: string; fewer: string; most: string; fewest: string },
  othersLabel: string,
  anyLabel = "any other",
): string {
  const total = lower + equal + higher;
  const shared = (n: number) => `shared with ${n === 1 ? "1 other" : `${formatNumber(n)} others`}`;
  if (equal === total) return `the same as ${total === 1 ? "the other" : `all ${formatNumber(total)} others`}`;
  if (higher === 0) return equal === 0 ? `${words.more} than ${anyLabel}` : `${words.most}, ${shared(equal)}`;
  if (lower === 0) return equal === 0 ? `${words.fewer} than ${anyLabel}` : `${words.fewest}, ${shared(equal)}`;
  return lower >= higher
    ? `${words.more} than ${formatNumber(lower)} of ${othersLabel}`
    : `${words.fewer} than ${formatNumber(higher)} of ${othersLabel}`;
}

export interface Peer {
  id: number;
  ports: number;
  maxKw: number;
}

export interface ReadingContext {
  /** Snapshot date, YYYY-MM-DD. Ages are measured to it, never to the clock. */
  snapshotDate: string;
  /** Share of open public fast-charging sites with no vehicle class, 0 to 1 (the front page's figure). */
  blankShare: number;
  /**
   * Open public sites with the same truck tag as this site (this site
   * included if it is one of them). Empty for sites without a truck tag.
   */
  peers: readonly Peer[];
}

const CLASS_WORD = { HD: "heavy-duty", MD: "medium-duty" } as const;

function classSentence(site: Station, blankShare: number): string {
  switch (site.vehicleClass) {
    case "HD":
      return "Federal records say a heavy-duty truck (Class 7–8) can physically reach this site. The tag says nothing about capacity, so it does not tell you how many trucks can charge here at once.";
    case "MD":
      return "The largest vehicle federal records say can physically reach this site is a medium-duty truck (Class 3–6). The tag says nothing about capacity, so it does not tell you how many trucks can charge here at once.";
    case "LD":
      return "The largest vehicle federal records say can physically reach this site is a car or pickup (Class 1–2), so ChargeFleet does not count it as truck charging.";
    default:
      return `The record leaves the vehicle class blank, as it is for ${Math.round(blankShare * 100)}% of open public fast-charging sites. Blank means not reported, not cars only, and ChargeFleet does not count the site as truck charging whatever its power.`;
  }
}

/**
 * Compares a truck site's ports and power with the open public sites that
 * carry the same tag. A planned or unavailable site is compared with the open
 * ones and is never said to "have" ports it does not yet offer.
 */
function comparisonSentence(site: Station, peers: readonly Peer[]): string | null {
  if (site.vehicleClass !== "HD" && site.vehicleClass !== "MD") return null;
  const word = CLASS_WORD[site.vehicleClass];
  const isPeer = peers.some((peer) => peer.id === site.id);
  const others = peers.filter((peer) => peer.id !== site.id);
  if (others.length === 0) {
    return isPeer
      ? `It is the only open public site marked ${word}.`
      : `No open public site is marked ${word} to compare it with.`;
  }

  const rated = peers.filter((peer) => peer.maxKw > 0);
  const medianPorts = median(peers.map((peer) => peer.ports));
  const typical =
    rated.length > 0
      ? `The median open public site marked ${word} has ${plural(medianPorts, "fast port")} and a top power of ${formatPower(median(rated.map((peer) => peer.maxKw)))}.`
      : `The median open public site marked ${word} has ${plural(medianPorts, "fast port")}.`;

  const othersLabel = isPeer ? `the other ${formatNumber(others.length)}` : `the ${formatNumber(others.length)}`;
  const anyLabel = isPeer ? "any other" : "any of them";
  const subject =
    site.status === "P"
      ? "This one is planned with"
      : site.status === "T"
        ? "This one, temporarily unavailable, lists"
        : "This one has";
  const ports = relation(
    compare(site.ports, others.map((peer) => peer.ports)),
    { more: "more ports", fewer: "fewer ports", most: "the most ports", fewest: "the fewest ports" },
    othersLabel,
    anyLabel,
  );

  if (site.maxKw <= 0) {
    return `${typical} ${subject} ${plural(site.ports, "fast port")}, ${ports}, and its record gives no power rating.`;
  }
  const ratedOthers = others.filter((peer) => peer.maxKw > 0);
  const ratedLabel =
    ratedOthers.length === others.length ? "them" : `the ${formatNumber(ratedOthers.length)} that report power`;
  const power =
    ratedOthers.length > 0
      ? relation(
          compare(site.maxKw, ratedOthers.map((peer) => peer.maxKw)),
          {
            more: "a higher top power",
            fewer: "a lower top power",
            most: "the highest top power",
            fewest: "the lowest top power",
          },
          ratedLabel,
          anyLabel,
        )
      : null;
  return `${typical} ${subject} ${plural(site.ports, "fast port")} at up to ${formatPower(site.maxKw)}: ${ports}${power ? `, and ${power}` : ""}.`;
}

function ageSentence(site: Station, snapshotDate: string): string {
  const parts: string[] = [];
  if (site.confirmed && site.confirmed === snapshotDate) {
    parts.push(
      `The Department of Energy last confirmed the record on ${formatDate(site.confirmed)}, the date of this snapshot.`,
    );
  } else if (site.confirmed && site.confirmed < snapshotDate) {
    parts.push(
      `The Department of Energy last confirmed the record on ${formatDate(site.confirmed)}, ${describeAge(site.confirmed, snapshotDate)} before this snapshot.`,
    );
    if (site.network === "Non-Networked" && monthsBetween(site.confirmed, snapshotDate) >= 24) {
      parts.push("That is longer than the every-other-year check AFDC describes for non-networked sites.");
    }
    if (site.updated && site.updated > site.confirmed) {
      parts.push(`The record itself was last changed on ${formatDate(site.updated)}.`);
    }
  } else if (site.confirmed) {
    parts.push(`The Department of Energy last confirmed the record on ${formatDate(site.confirmed)}.`);
  } else {
    parts.push("The record does not say when the Department of Energy last confirmed it.");
  }
  if (site.expected && site.expected < snapshotDate && (site.status === "P" || site.status === "T")) {
    parts.push(
      site.status === "P"
        ? `It is still listed as planned, though the opening date in the record, ${formatDate(site.expected)}, has passed.`
        : `It is still listed as temporarily unavailable, though the reopening date in the record, ${formatDate(site.expected)}, has passed.`,
    );
  }
  return parts.join(" ");
}

/**
 * "What to make of this record": two to four short computed paragraphs that
 * help a reader judge the site's tag, in the order class, comparison, age.
 */
export function readRecord(site: Station, context: ReadingContext): string[] {
  const paragraphs: string[] = [];
  if (site.access === "private") {
    paragraphs.push(
      "The record lists the site as private, so ChargeFleet leaves it out of its counts of public sites.",
    );
  }
  paragraphs.push(classSentence(site, context.blankShare));
  const comparison = comparisonSentence(site, context.peers);
  if (comparison) paragraphs.push(comparison);
  paragraphs.push(ageSentence(site, context.snapshotDate));
  return paragraphs;
}

/** The figures the methodology page quotes, all computed from one snapshot. */
export interface MethodFacts {
  date: string;
  fetchedAt: string;
  /** fetchedAt in words, US Pacific time: "November 27, 2026 at 9:30 PM". */
  fetchedLabel: string;
  /** Records in the snapshot, public and private. */
  records: number;
  /** Public sites with fast charging, by status. */
  publicSites: { total: number; open: number; planned: number; unavailable: number };
  /** Public sites by vehicle class, any status. */
  publicClasses: ClassCounts;
  /** Share of public sites, any status, whose class is blank, 0 to 1. */
  blankShare: number;
  /** The same share among open public sites only, the front page's figure. */
  blankShareOpen: number;
  /** Public sites outside the 50 states and DC, by state code. */
  outside: { state: string; count: number }[];
  heavy: {
    total: number;
    open: number;
    planned: number;
    minPorts: number;
    maxPorts: number;
    minKw: number;
    maxKw: number;
    /** Heavy-duty sites with four or fewer fast ports. */
    small: number;
    /** Heavy-duty sites whose record names a gas station or convenience store. */
    atFuelStops: number;
    /** Heavy-duty sites last confirmed before October 2024, when AFDC moved Class 6 to medium-duty. */
    confirmedBeforeClassChange: number;
  };
  medium: { total: number; open: number; planned: number };
  /** Public sites without a truck tag that have a port rated 350 kW or more. */
  untaggedHighPower: number;
  /** Public sites whose record calls them a truck stop or travel center but carry no truck tag. */
  untaggedTruckStops: number;
  megawatt: { open: number; planned: number };
  /** Private sites with fast charging, and how many of them carry a truck tag. */
  privateSites: { total: number; truck: number };
  /** Open public sites with no open date in the record. */
  openWithoutDate: number;
}

export const CLASS_CHANGE_DATE = "2024-10-01";

const PACIFIC = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  dateStyle: "long",
  timeStyle: "short",
});

const isTruckTagged = (station: Station) => station.vehicleClass === "HD" || station.vehicleClass === "MD";

export function methodFacts(dataset: Dataset): MethodFacts {
  const stations = dataset.stations;
  const publicSites = stations.filter((station) => station.access === "public");
  const privateSites = stations.filter((station) => station.access === "private");
  const classes = countByClass(publicSites);
  const openClasses = countByClass(publicSites.filter((station) => station.status === "E"));
  const heavy = publicSites.filter((station) => station.vehicleClass === "HD");
  const medium = publicSites.filter((station) => station.vehicleClass === "MD");
  const ratedHeavy = heavy.map((station) => station.maxKw).filter((kw) => kw > 0);
  const heavyPorts = heavy.map((station) => station.ports);

  const outside = new Map<string, number>();
  for (const station of publicSites) {
    if (!FIFTY_STATES_AND_DC.has(station.state)) outside.set(station.state, (outside.get(station.state) ?? 0) + 1);
  }

  return {
    date: dataset.date,
    fetchedAt: dataset.fetchedAt,
    fetchedLabel: PACIFIC.format(new Date(dataset.fetchedAt)),
    records: stations.length,
    publicSites: {
      total: publicSites.length,
      open: publicSites.filter((station) => station.status === "E").length,
      planned: publicSites.filter((station) => station.status === "P").length,
      unavailable: publicSites.filter((station) => station.status === "T").length,
    },
    publicClasses: classes,
    blankShare: classes.total ? classes.none / classes.total : 0,
    blankShareOpen: openClasses.total ? openClasses.none / openClasses.total : 0,
    outside: [...outside.entries()]
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state)),
    heavy: {
      total: heavy.length,
      open: heavy.filter((station) => station.status === "E").length,
      planned: heavy.filter((station) => station.status === "P").length,
      minPorts: heavyPorts.length ? Math.min(...heavyPorts) : 0,
      maxPorts: heavyPorts.length ? Math.max(...heavyPorts) : 0,
      minKw: ratedHeavy.length ? Math.min(...ratedHeavy) : 0,
      maxKw: ratedHeavy.length ? Math.max(...ratedHeavy) : 0,
      small: heavy.filter((station) => station.ports <= 4).length,
      atFuelStops: heavy.filter(
        (station) => station.facility === "GAS_STATION" || station.facility === "CONVENIENCE_STORE",
      ).length,
      confirmedBeforeClassChange: heavy.filter(
        (station) => station.confirmed !== null && station.confirmed < CLASS_CHANGE_DATE,
      ).length,
    },
    medium: {
      total: medium.length,
      open: medium.filter((station) => station.status === "E").length,
      planned: medium.filter((station) => station.status === "P").length,
    },
    untaggedHighPower: publicSites.filter((station) => !isTruckTagged(station) && station.maxKw >= 350).length,
    untaggedTruckStops: publicSites.filter(
      (station) =>
        !isTruckTagged(station) && (station.facility === "TRUCK_STOP" || station.facility === "TRAVEL_CENTER"),
    ).length,
    megawatt: {
      open: publicSites.filter((station) => station.status === "E" && hasMegawatt(station)).length,
      planned: publicSites.filter((station) => station.status === "P" && hasMegawatt(station)).length,
    },
    privateSites: {
      total: privateSites.length,
      truck: privateSites.filter((station) => station.vehicleClass === "HD" || station.vehicleClass === "MD")
        .length,
    },
    openWithoutDate: publicSites.filter((station) => station.status === "E" && !station.opened).length,
  };
}
