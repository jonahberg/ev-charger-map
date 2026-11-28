import { formatMonth, formatNumber, formatPower, plural } from "@/lib/format";
import { networkName, STATE_NAMES } from "./labels";
import { countByClass, hasMegawatt, isTruckSite, type ClassCounts } from "./stats";
import { isState, stateRows, type StateRow } from "./states";
import type { Dataset, PortGroup, Station, Status, VehicleClass } from "./types";

/**
 * Everything the front page shows below its map, computed from one snapshot.
 * Pure functions only, so each figure and each sentence can be tested.
 */

// ---------------------------------------------------------------- helpers

/** A share as readers write it: "76%", "1.7%", "0.1%", "<0.1%". */
export function formatShare(part: number, whole: number): string {
  if (whole <= 0 || part <= 0) return "0%";
  const value = (part / whole) * 100;
  if (value >= 99.5 && part < whole) return ">99%";
  if (value >= 10) return `${Math.round(value)}%`;
  if (value < 0.1) return "<0.1%";
  return `${value.toFixed(1).replace(/\.0$/, "")}%`;
}

/** ["A"] -> "A", ["A", "B"] -> "A and B", ["A", "B", "C"] -> "A, B and C". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Short names used in running text. */
const SHORT_NAMES: Record<string, string> = { DC: "DC", PR: "Puerto Rico" };

/** True when a record lists no network. Such sites are run by separate operators. */
export function isIndependent(code: string | null): boolean {
  return !code || code === "Non-Networked";
}

export interface SiteRow {
  id: number;
  name: string;
  city: string;
  state: string;
  /** Display name of the network, "Independent" when the record lists none. */
  network: string;
  status: Status;
  vehicleClass: VehicleClass;
  maxKw: number;
  ports: number;
  groups: PortGroup[];
  opened: string | null;
  expected: string | null;
  megawatt: boolean;
  mcsPorts: number;
}

export function siteRow(station: Station): SiteRow {
  return {
    id: station.id,
    name: station.name,
    city: station.city,
    state: station.state,
    network: isIndependent(station.network) ? "Independent" : networkName(station.network),
    status: station.status,
    vehicleClass: station.vehicleClass,
    maxKw: station.maxKw,
    ports: station.ports,
    groups: station.portGroups,
    opened: station.opened,
    expected: station.expected,
    megawatt: hasMegawatt(station),
    mcsPorts: station.portGroups
      .filter((group) => group.connector === "MCS")
      .reduce((sum, group) => sum + group.count, 0),
  };
}

/** "3 MCS at 1.2 MW", one entry per group of identical ports. */
export function portSummary(groups: PortGroup[]): string[] {
  return groups.map((group) =>
    group.kw ? `${formatNumber(group.count)} ${group.connector} at ${formatPower(group.kw)}` : `${formatNumber(group.count)} ${group.connector}, power not reported`,
  );
}

/** "Open since Apr 2024", "Planned, expected Dec 2026", "Temporarily unavailable". */
export function statusText(site: Pick<SiteRow, "status" | "opened" | "expected">): string {
  if (site.status === "E") return site.opened ? `Open since ${formatMonth(site.opened)}` : "Open";
  if (site.status === "P") return site.expected ? `Planned, expected ${formatMonth(site.expected)}` : "Planned";
  return "Temporarily unavailable";
}

const STATUS_ORDER: Record<Status, number> = { E: 0, T: 1, P: 2 };

/** Open sites first, most ports first; then unavailable; then planned, soonest expected first. */
export function compareSites(a: SiteRow, b: SiteRow): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (a.status === "P" ? (a.expected ?? "9999").localeCompare(b.expected ?? "9999") : 0) ||
    b.ports - a.ports ||
    b.maxKw - a.maxKw ||
    a.name.localeCompare(b.name)
  );
}

// ---------------------------------------------------------------- states

export interface StateBar {
  code: string;
  name: string;
  slug: string;
  open: number;
  planned: number;
  /** Fast ports at the open sites counted in `open`. */
  ports: number;
}

export interface StatesSummary {
  /** Every state with an open or planned heavy-duty site, most open first. */
  hd: StateBar[];
  /** The states with the most open medium-duty sites. */
  md: StateBar[];
  /** States (of the 50) with at least one open heavy-duty site. */
  statesWithHd: number;
  /** DC and Puerto Rico, by name, when they have one. */
  othersWithHd: string[];
  statesWithoutHd: number;
  othersWithoutHd: string[];
  /** Places (states, DC, Puerto Rico) with any open site marked for trucks. */
  withTruckSite: number;
  withMd: number;
  /** States (of the 50) with no open site marked for trucks of either class, and DC or Puerto Rico by name. */
  statesWithoutTruck: number;
  othersWithoutTruck: string[];
  places: number;
  /** The state with the most open medium-duty sites, and the network with the most of them there. */
  mdLeader: { name: string; sites: number; network: string; networkSites: number } | null;
}

function bar(row: StateRow, kind: "hd" | "md"): StateBar {
  return {
    code: row.code,
    name: row.name,
    slug: row.slug,
    open: kind === "hd" ? row.hd : row.md,
    planned: kind === "hd" ? row.plannedHd : row.plannedMd,
    ports: kind === "hd" ? row.hdPorts : row.mdPorts,
  };
}

function compareBars(a: StateBar, b: StateBar): number {
  return b.open - a.open || b.planned - a.planned || b.ports - a.ports || a.name.localeCompare(b.name);
}

export function summarizeStates(rows: StateRow[], stations: Station[] = [], mdLimit = 12): StatesSummary {
  const withHd = rows.filter((row) => row.hd > 0);
  const withoutHd = rows.filter((row) => row.hd === 0);
  const withoutTruck = rows.filter((row) => row.hd + row.md === 0);
  const leader = rows.filter((row) => row.md > 0).sort((a, b) => b.md - a.md || a.name.localeCompare(b.name))[0];
  let mdLeader: StatesSummary["mdLeader"] = null;
  if (leader) {
    const perNetwork = new Map<string, number>();
    for (const station of stations) {
      if (station.access !== "public" || station.status !== "E" || station.vehicleClass !== "MD") continue;
      if (station.state !== leader.code || isIndependent(station.network)) continue;
      const name = networkName(station.network);
      perNetwork.set(name, (perNetwork.get(name) ?? 0) + 1);
    }
    const [network, networkSites] = [...perNetwork.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? ["", 0];
    mdLeader = { name: leader.name, sites: leader.md, network, networkSites };
  }
  return {
    hd: rows
      .filter((row) => row.hd > 0 || row.plannedHd > 0)
      .map((row) => bar(row, "hd"))
      .sort(compareBars),
    md: rows
      .filter((row) => row.md > 0 || row.plannedMd > 0)
      .map((row) => bar(row, "md"))
      .sort(compareBars)
      .slice(0, mdLimit),
    statesWithHd: withHd.filter((row) => isState(row.code)).length,
    othersWithHd: withHd.filter((row) => !isState(row.code)).map((row) => SHORT_NAMES[row.code] ?? row.name),
    statesWithoutHd: withoutHd.filter((row) => isState(row.code)).length,
    othersWithoutHd: withoutHd.filter((row) => !isState(row.code)).map((row) => SHORT_NAMES[row.code] ?? row.name),
    withTruckSite: rows.filter((row) => row.hd + row.md > 0).length,
    withMd: rows.filter((row) => row.md > 0).length,
    statesWithoutTruck: withoutTruck.filter((row) => isState(row.code)).length,
    othersWithoutTruck: withoutTruck.filter((row) => !isState(row.code)).map((row) => SHORT_NAMES[row.code] ?? row.name),
    places: rows.length,
    mdLeader,
  };
}

export function places(states: number, others: string[]): { text: string; many: boolean } {
  const parts = [...(states > 0 ? [plural(states, "state")] : []), ...others];
  return { text: joinNames(parts), many: states + others.length > 1 };
}

export function statesHeading(summary: StatesSummary): string {
  const have = places(summary.statesWithHd, summary.othersWithHd);
  const lack = places(summary.statesWithoutHd, summary.othersWithoutHd);
  if (!have.text) return "No state has an open heavy-duty site on record";
  const first = `${have.text} ${have.many ? "have" : "has"} an open heavy-duty site`;
  if (!lack.text) return `${first}, and so does every other place in the data`;
  return `${first}. ${lack.text} ${lack.many ? "have" : "has"} none`;
}

// ---------------------------------------------------------------- growth

export interface YearBucket {
  key: string;
  label: string;
  /** First and last calendar year in the bucket. */
  from: number;
  to: number;
  HD: number;
  MD: number;
  /** Open public fast-charging sites of any class that opened in these years. */
  all: number;
}

export interface Growth {
  buckets: YearBucket[];
  /** The snapshot's year, which is not over yet. */
  latestYear: number;
  /** The snapshot date: the latest year runs to here. */
  through: string;
  truckTotal: number;
  /** Open truck sites with no open date in the record; they are not in any bucket. */
  undated: number;
  /** Truck sites that opened in `since` or later. */
  recent: { since: number; count: number };
  /** The year with the most truck sites, and the networks behind most of them. */
  peak: { year: number; count: number; all: number; networks: { name: string; count: number }[] } | null;
}

const SHOWN_YEARS = 8;

export function computeGrowth(stations: Station[], date: string): Growth {
  const latestYear = Number(date.slice(0, 4));
  const firstShown = latestYear - SHOWN_YEARS + 1;
  const openPublic = stations.filter((station) => station.access === "public" && station.status === "E");
  const trucks = openPublic.filter(isTruckSite);
  const dated = trucks.filter((station) => station.opened);
  const yearOf = (station: Station) => Number(station.opened!.slice(0, 4));

  const earliest = dated.reduce((min, station) => Math.min(min, yearOf(station)), latestYear);
  const start = Math.max(firstShown, earliest);
  const buckets: YearBucket[] = [];
  if (earliest < start) {
    buckets.push({ key: "before", label: `Before ${start}`, from: earliest, to: start - 1, HD: 0, MD: 0, all: 0 });
  }
  for (let year = start; year <= latestYear; year += 1) {
    buckets.push({ key: String(year), label: String(year), from: year, to: year, HD: 0, MD: 0, all: 0 });
  }
  const bucketFor = (year: number) => buckets.find((bucket) => year >= bucket.from && year <= bucket.to);

  for (const station of openPublic) {
    if (!station.opened) continue;
    const bucket = bucketFor(yearOf(station));
    if (!bucket) continue;
    bucket.all += 1;
    if (station.vehicleClass === "HD") bucket.HD += 1;
    else if (station.vehicleClass === "MD") bucket.MD += 1;
  }

  const since = latestYear - 2;
  const years = buckets.filter((bucket) => bucket.from === bucket.to);
  const top = years.reduce<YearBucket | null>(
    (best, bucket) => (bucket.HD + bucket.MD > (best ? best.HD + best.MD : 0) ? bucket : best),
    null,
  );
  let peak: Growth["peak"] = null;
  if (top) {
    const perNetwork = new Map<string, number>();
    for (const station of dated) {
      if (yearOf(station) !== top.from || isIndependent(station.network)) continue;
      const name = networkName(station.network);
      perNetwork.set(name, (perNetwork.get(name) ?? 0) + 1);
    }
    peak = {
      year: top.from,
      count: top.HD + top.MD,
      all: top.all,
      networks: [...perNetwork.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, 2),
    };
  }

  return {
    buckets,
    latestYear,
    through: date,
    truckTotal: trucks.length,
    undated: trucks.length - dated.length,
    recent: { since, count: dated.filter((station) => yearOf(station) >= since).length },
    peak,
  };
}

export function growthHeading(growth: Growth): string {
  const { truckTotal, recent } = growth;
  if (truckTotal === 0) return "No open site is marked for trucks yet";
  if (recent.count === truckTotal) return `Every open site marked for trucks opened in ${recent.since} or later`;
  return `${formatNumber(recent.count)} of the ${formatNumber(truckTotal)} open sites marked for trucks opened in ${recent.since} or later`;
}

// ---------------------------------------------------------------- networks

export interface NetworkRow {
  key: string;
  name: string;
  independent: boolean;
  sites: number;
  ports: number;
  states: number;
  maxKw: number;
}

export interface NetworkTable {
  rows: NetworkRow[];
  /** Networks folded into one line after the first rows. */
  other: { networks: number; sites: number; ports: number } | null;
  sites: number;
  ports: number;
}

export function networkTable(stations: Station[], limit = Infinity): NetworkTable {
  const groups = new Map<string, { row: NetworkRow; states: Set<string> }>();
  for (const station of stations) {
    const independent = isIndependent(station.network);
    const key = independent ? "independent" : station.network!;
    let group = groups.get(key);
    if (!group) {
      group = {
        row: {
          key,
          name: independent ? "Independent" : networkName(station.network),
          independent,
          sites: 0,
          ports: 0,
          states: 0,
          maxKw: 0,
        },
        states: new Set(),
      };
      groups.set(key, group);
    }
    group.row.sites += 1;
    group.row.ports += station.ports;
    group.row.maxKw = Math.max(group.row.maxKw, station.maxKw);
    group.states.add(station.state);
  }
  const rows = [...groups.values()]
    .map(({ row, states }) => ({ ...row, states: states.size }))
    .sort((a, b) => b.ports - a.ports || b.sites - a.sites || a.name.localeCompare(b.name));
  const shown = rows.slice(0, limit);
  const rest = rows.slice(limit);
  return {
    rows: shown,
    other: rest.length
      ? {
          networks: rest.length,
          sites: rest.reduce((sum, row) => sum + row.sites, 0),
          ports: rest.reduce((sum, row) => sum + row.ports, 0),
        }
      : null,
    sites: stations.length,
    ports: stations.reduce((sum, station) => sum + station.ports, 0),
  };
}

export function networksHeading(hd: NetworkTable, md: NetworkTable): string {
  const topHd = hd.rows.find((row) => !row.independent);
  if (topHd) {
    return `${topHd.name} runs ${formatNumber(topHd.sites)} of the ${formatNumber(hd.sites)} open heavy-duty sites, with ${formatNumber(topHd.ports)} of their ${formatNumber(hd.ports)} fast ports`;
  }
  const topMd = md.rows.find((row) => !row.independent);
  if (topMd) {
    return `${topMd.name} runs ${formatNumber(topMd.sites)} of the ${formatNumber(md.sites)} open medium-duty sites`;
  }
  return "No charging network runs an open site marked for trucks";
}

// ---------------------------------------------------------------- megawatt

export function megawattHeading(sites: SiteRow[]): string {
  const open = sites.filter((site) => site.status === "E").length;
  const planned = sites.filter((site) => site.status === "P").length;
  const networks = new Set(sites.map((site) => site.network));
  const states = new Set(sites.map((site) => site.state));
  let where = "";
  if (sites.length > 0 && networks.size === 1 && states.size === 1) {
    const network = sites[0].network;
    const state = sites[0].state;
    const named = network === "Independent" ? "independent" : network;
    where =
      sites.length === 1
        ? `, a ${named} site in ${stateLabel(state)}`
        : `, ${sites.length === 2 ? "both" : "all"} ${named} sites in ${stateLabel(state)}`;
  }
  if (open === 0 && planned === 0) return "No site on record offers megawatt charging";
  if (open === 0) return `No open site offers megawatt charging. ${plural(planned, "is", "are")} planned${where}`;
  const head = `${plural(open, "open site")} ${open === 1 ? "offers" : "offer"} megawatt charging`;
  const more = planned ? `, and ${formatNumber(planned)} more ${planned === 1 ? "is" : "are"} planned` : "";
  return `${head}${more}${where}`;
}

function stateLabel(code: string): string {
  return SHORT_NAMES[code] ?? STATE_NAMES[code] ?? code;
}

// ---------------------------------------------------------------- planned

export interface Planned {
  sites: SiteRow[];
  hd: number;
  md: number;
  /** Expected date before the snapshot date. */
  passed: number;
  upcoming: number;
  undated: number;
}

export function computePlanned(stations: Station[], date: string): Planned {
  const sites = stations
    .filter((station) => station.access === "public" && station.status === "P" && isTruckSite(station))
    .map(siteRow)
    .sort(compareSites);
  return {
    sites,
    hd: sites.filter((site) => site.vehicleClass === "HD").length,
    md: sites.filter((site) => site.vehicleClass === "MD").length,
    passed: sites.filter((site) => site.expected && site.expected < date).length,
    upcoming: sites.filter((site) => site.expected && site.expected >= date).length,
    undated: sites.filter((site) => !site.expected).length,
  };
}

export function plannedHeading(planned: Planned): string {
  const total = planned.sites.length;
  if (total === 0) return "No site marked for trucks is planned on record";
  const head = `${plural(total, "site")} marked for trucks ${total === 1 ? "is" : "are"} planned`;
  if (planned.passed === 0) return head;
  if (total === 1) return `${head}, and its expected opening date has passed`;
  if (planned.passed === total) return `${head}, and every one lists an expected opening date that has passed`;
  return `${head}. ${formatNumber(planned.passed)} ${planned.passed === 1 ? "lists" : "list"} an expected opening date that has passed`;
}

/** "2026-05-31" -> "2026-Q2". */
export function quarterKey(iso: string): string {
  const [year, month] = iso.split("-").map(Number);
  return `${year}-Q${Math.floor((month - 1) / 3) + 1}`;
}

/** Every calendar quarter from the first date's to the last date's, inclusive. */
export function quarterRange(first: string, last: string): string[] {
  const [startYear, startQuarter] = quarterKey(first).split("-Q").map(Number);
  const [endYear, endQuarter] = quarterKey(last).split("-Q").map(Number);
  const keys: string[] = [];
  for (let year = startYear, quarter = startQuarter; year < endYear || (year === endYear && quarter <= endQuarter); ) {
    keys.push(`${year}-Q${quarter}`);
    quarter += 1;
    if (quarter > 4) {
      quarter = 1;
      year += 1;
    }
  }
  return keys;
}

// ---------------------------------------------------------------- mix

export function mixHeading(mix: ClassCounts): string {
  if (mix.total === 0) return "No open fast-charging site is on record";
  if (mix.none === 0) return "Every open fast-charging site reports which vehicles can reach it";
  return `${formatShare(mix.none, mix.total)} of open fast-charging sites have no vehicle class on record`;
}

// ---------------------------------------------------------------- all of it

export interface Overview {
  date: string;
  /** Open public fast-charging sites by the record's vehicle class. */
  mix: ClassCounts;
  plannedAll: number;
  unavailableAll: number;
  /** Private records (fleet depots and the like), any status. */
  privateSites: number;
  states: StatesSummary;
  growth: Growth;
  networks: { hd: NetworkTable; md: NetworkTable };
  megawatt: SiteRow[];
  planned: Planned;
  heavy: SiteRow[];
}

export function computeOverview(dataset: Dataset): Overview {
  const { stations, date } = dataset;
  const publicSites = stations.filter((station) => station.access === "public");
  const open = publicSites.filter((station) => station.status === "E");
  return {
    date,
    mix: countByClass(open),
    plannedAll: publicSites.filter((station) => station.status === "P").length,
    unavailableAll: publicSites.filter((station) => station.status === "T").length,
    privateSites: stations.length - publicSites.length,
    states: summarizeStates(stateRows(stations), stations),
    growth: computeGrowth(stations, date),
    networks: {
      hd: networkTable(open.filter((station) => station.vehicleClass === "HD")),
      md: networkTable(
        open.filter((station) => station.vehicleClass === "MD"),
        8,
      ),
    },
    megawatt: publicSites.filter(hasMegawatt).map(siteRow).sort(compareSites),
    planned: computePlanned(stations, date),
    heavy: publicSites
      .filter((station) => station.vehicleClass === "HD")
      .map(siteRow)
      .sort(compareSites),
  };
}
