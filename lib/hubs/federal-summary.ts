/**
 * The figures /method gives for why the list is not built from federal station
 * records: how many of the open hubs the locator lists, how few of the sites it
 * marks for trucks show a sign of serving them, and where its medium-duty marks
 * come from. Pure; the cached read is getFederalFigures in ./queries.ts.
 */
import type { Station } from "../data/types";
import { formatNumber } from "../format";
import { markedEvidence, type TruckEvidence } from "./evidence";
import type { FederalFacts } from "./federal-detail";
import { isOpen } from "./stats";
import type { Hub } from "./types";

// Medium-duty marks ------------------------------------------------------------

/**
 * A network "marks nearly all of its own sites" medium-duty when it has at
 * least `minSites` open public fast-charging records and at least `minShare`
 * of them carry the medium-duty mark. Sites with no network, and AFDC's
 * Non-Networked code, are not a network.
 */
export const BLANKET_RULE = { minSites: 10, minShare: 0.8 } as const;

export interface BlanketRule {
  minSites: number;
  minShare: number;
}

export interface BlanketNetwork {
  /** AFDC network code. */
  code: string;
  /** Open public fast-charging records on the network. */
  sites: number;
  /** Of those, the ones marked medium-duty. */
  marked: number;
}

export interface MediumDutyMarks {
  /** Open public fast-charging records marked medium-duty. */
  marked: number;
  /** Of those, the ones on networks that meet the rule. */
  fromBlanket: number;
  /** The networks that meet the rule, most marks first. */
  networks: BlanketNetwork[];
}

const NOT_A_NETWORK = new Set(["Non-Networked"]);

const isOpenPublic = (station: Station) => station.access === "public" && station.status === "E";

/** Where the medium-duty marks on open public records come from. */
export function mediumDutyMarks(
  stations: readonly Station[],
  rule: BlanketRule = BLANKET_RULE,
): MediumDutyMarks {
  const byNetwork = new Map<string, BlanketNetwork>();
  let marked = 0;
  for (const station of stations) {
    if (!isOpenPublic(station)) continue;
    const isMarked = station.vehicleClass === "MD";
    if (isMarked) marked += 1;
    const code = station.network;
    if (code === null || NOT_A_NETWORK.has(code)) continue;
    const network = byNetwork.get(code) ?? { code, sites: 0, marked: 0 };
    network.sites += 1;
    if (isMarked) network.marked += 1;
    byNetwork.set(code, network);
  }
  const networks = [...byNetwork.values()]
    .filter((network) => network.sites >= rule.minSites && network.marked / network.sites >= rule.minShare)
    .sort((a, b) => b.marked - a.marked || a.code.localeCompare(b.code));
  return { marked, fromBlanket: networks.reduce((sum, network) => sum + network.marked, 0), networks };
}

// The four signs of serving trucks -------------------------------------------------

/** The four signs, in the words /method uses. */
export const SIGN_WORDS: Record<Exclude<keyof TruckEvidence, "any">, string> = {
  megawatt: "a megawatt charger",
  truckStop: "a truck stop",
  truckOperator: "a truck charging operator",
  truckName: "truck words in the name",
};

// The figures and the sentences ----------------------------------------------------

export interface FederalFigures {
  /** Open hubs on the list. */
  open: number;
  /** Of those, the ones a reviewer found in the federal snapshot. */
  listed: number;
  /** Open public sites the federal records mark for medium- or heavy-duty trucks. */
  marked: number;
  /** Of those, the ones that show at least one of the four signs of serving trucks. */
  withSign: number;
  /** Open public sites marked medium-duty. */
  mediumDuty: number;
  /** Of those, the ones on networks that mark nearly all their sites that way. */
  fromBlanket: number;
  /** Those networks by name, most marks first. */
  networks: string[];
}

/**
 * The figures from the hub list, what each hub's reviewed records say
 * (`federalFactsBySlug`: a hub is listed when it has an entry) and the
 * snapshot. `name` turns a network code into its name.
 */
export function federalFigures(
  hubs: readonly Hub[],
  facts: Readonly<Record<string, FederalFacts>>,
  stations: readonly Station[],
  name: (code: string) => string = (code) => code,
): FederalFigures {
  const open = hubs.filter(isOpen);
  const evidence = markedEvidence(stations);
  const marks = mediumDutyMarks(stations);
  return {
    open: open.length,
    listed: open.filter((hub) => facts[hub.slug]).length,
    marked: evidence.marked,
    withSign: evidence.withSign,
    mediumDuty: marks.marked,
    fromBlanket: marks.fromBlanket,
    networks: marks.networks.map((network) => name(network.code)),
  };
}

/** "a, b, c or d" */
function either(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;
}

/** "a, b, c and d" */
function both(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Networks are named when there are this many or fewer; past that they are counted. */
const NAMED_NETWORKS = 5;

/**
 * Why the list is not built from federal records, in three sentences or
 * fewer, every number computed: how many open hubs the locator lists, how
 * many of the sites it marks for trucks show a sign of serving them, and how
 * many of its medium-duty marks come from networks that mark nearly all their
 * sites. A sentence with nothing to say is left out.
 */
export function whyNotFederal(figures: FederalFigures, rule: BlanketRule = BLANKET_RULE): string[] {
  const sentences: string[] = [];
  const n = formatNumber;

  const { open, listed } = figures;
  if (open === 1) {
    sentences.push(`The federal station locator ${listed ? "lists" : "does not list"} the one open hub.`);
  } else if (open > 1) {
    const which =
      listed === 0
        ? `none of the ${n(open)}`
        : listed === open
          ? `all ${n(open)}`
          : `${n(listed)} of the ${n(open)}`;
    sentences.push(`The federal station locator lists ${which} open hubs.`);
  }

  const { marked, withSign } = figures;
  const signs = either(Object.values(SIGN_WORDS));
  if (marked === 0) {
    sentences.push("It marks no open public site for medium- or heavy-duty trucks.");
  } else {
    const sites = marked === 1 ? "the one open public site" : `the ${n(marked)} open public sites`;
    const show =
      withSign === 0
        ? `none shows a sign of serving them, such as ${signs}`
        : `${n(withSign)} ${withSign === 1 ? "shows" : "show"} a sign of serving them: ${signs}`;
    sentences.push(`Of ${sites} it marks for medium- or heavy-duty trucks, ${show}.`);
  }

  const { mediumDuty, fromBlanket, networks } = figures;
  if (mediumDuty > 0 && networks.length > 0) {
    const one = networks.length === 1;
    const who =
      networks.length <= NAMED_NETWORKS
        ? `${both(networks)}, ${one ? "a network that marks" : "networks that mark"}`
        : `${n(networks.length)} networks that mark`;
    const share = `${Math.round(rule.minShare * 100)}%`;
    sentences.push(
      `Of the ${n(mediumDuty)} it marks medium-duty, ${n(fromBlanket)} belong to ${who} at least ${share} of ${one ? "its" : "their"} sites that way.`,
    );
  }
  return sentences;
}
