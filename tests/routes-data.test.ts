/**
 * The route check on the committed files: the interstates and the hub list.
 * Rules, not counts, so new hubs do not break it: every town with a hub on an
 * interstate can be picked as an end, a stretch that ends at a town takes in
 * all of that town's hubs, and a hub placed at its city's center is not lost
 * because that point sits a few miles off the interstate.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { InterstatesFile } from "@/lib/corridors/types";
import {
  checkStretch,
  ON_ROUTE_MILES,
  placeHubs,
  placeId,
  routePlaces,
  stretchMiles,
} from "@/lib/hubs/routes";
import type { HubList } from "@/lib/hubs/types";

const root = process.cwd();
const interstates = JSON.parse(
  readFileSync(path.join(root, "data", "corridors", "interstates.json"), "utf8"),
) as InterstatesFile;
const { hubs } = JSON.parse(readFileSync(path.join(root, "data", "hubs", "hubs.json"), "utf8")) as HubList;

const routes = interstates.routes.map((route) => {
  const placed = placeHubs(route, hubs);
  const places = routePlaces(
    route,
    placed.map((entry) => ({ name: entry.hub.city, state: entry.hub.state, mile: entry.mile })),
  );
  return { route, placed, places };
});

describe("the route check on the committed data", () => {
  it.each(routes.map((entry) => [entry.route.id, entry] as const))(
    "%s offers every town with a hub on it as an end, and a stretch to that town takes in its hubs",
    (_, { placed, places }) => {
      const start = places[0];
      for (const entry of placed) {
        const id = placeId(entry.hub.city, entry.hub.state);
        const town = places.find((place) => place.id === id);
        if (id === start.id || id === places.at(-1)!.id) continue;
        expect(town, `${entry.hub.name} is in ${entry.hub.city}`).toBeDefined();
        const { fromMile, toMile } = stretchMiles(start, town!);
        const slugs = checkStretch(placed, fromMile, toMile, 250, "any").stops.map((stop) => stop.hub.slug);
        expect(slugs).toContain(entry.hub.slug);
      }
    },
  );

  it("keeps a hub placed at its city's center when that point is more than 5 miles off", () => {
    const wide = routes.flatMap(({ placed }) =>
      placed.filter((entry) => entry.approximate && entry.offMiles > ON_ROUTE_MILES),
    );
    expect(wide.length).toBeGreaterThan(0);
    for (const entry of wide) expect(entry.hub.coordsFrom).toBe("city");
  });

  it.each(routes.map((entry) => [entry.route.id, entry] as const))(
    "%s counts, with the switch on, every open hub it counted before, and only more hubs not open yet whose access is known",
    (_, { route, placed }) => {
      for (const driver of ["any", "fleet", "tesla"] as const) {
        const off = checkStretch(placed, 0, route.miles, 250, driver).stops;
        const on = checkStretch(placed, 0, route.miles, 250, driver, true).stops;
        expect(on.map((stop) => stop.hub.slug)).toEqual(off.map((stop) => stop.hub.slug));
        on.forEach((stop, index) => {
          if (off[index].usable) expect(stop.usable).toBe(true);
          if (stop.usable && !off[index].usable) {
            expect(stop.hub.status).not.toBe("open");
            expect(stop.hub.access).not.toBe("unknown");
          }
        });
      }
    },
  );

  it("puts every hub placed at Phoenix's center on I-10 between Los Angeles and Phoenix", () => {
    const { placed, places } = routes.find((entry) => entry.route.id === "i-10")!;
    const place = (id: string) => places.find((entry) => entry.id === id)!;
    const { fromMile, toMile } = stretchMiles(place("los-angeles-ca"), place("phoenix-az"));
    const stops = checkStretch(placed, fromMile, toMile, 250, "any").stops.map((stop) => stop.hub.slug);
    const atCenter = hubs.filter(
      (hub) => hub.city === "Phoenix" && hub.state === "AZ" && hub.coordsFrom === "city",
    );
    for (const hub of atCenter) expect(stops).toContain(hub.slug);
  });
});
