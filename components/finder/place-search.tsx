"use client";

import { createComboboxController } from "@ui-sdk/react/combobox";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useMemo, useState } from "react";
import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxStatus,
} from "@/components/ui/combobox";
import { STATE_NAMES } from "@/lib/data/labels";
import { fold, parsePlaceQuery, searchPlaces, searchZips, type Place } from "@/lib/finder/places";
import type { FinderSite } from "@/lib/finder/types";
import { SiteMark } from "./site-list";
import { usePlaces } from "./use-finder-data";

const STATE_CODES = new Set(Object.keys(STATE_NAMES));
const STATE_BY_NAME = new Map(Object.entries(STATE_NAMES).map(([code, name]) => [fold(name), code]));
const LIMIT = 6;

interface Result {
  key: string;
  label: string;
  detail: string;
  site?: FinderSite;
  place?: Place;
}

function searchSites(index: { site: FinderSite; name: string; city: string }[], query: string): FinderSite[] {
  const needle = fold(query);
  if (needle.length < 2) return [];
  const first: FinderSite[] = [];
  const rest: FinderSite[] = [];
  for (const entry of index) {
    if (entry.name.startsWith(needle)) first.push(entry.site);
    else if (` ${entry.name} ${entry.city}`.includes(` ${needle}`)) rest.push(entry.site);
    if (first.length >= LIMIT) break;
  }
  return [...first, ...rest].slice(0, LIMIT);
}

/**
 * One search box for site names, U.S. cities and ZIP codes. Places come from
 * the bundled Census gazetteer, fetched the first time the box gets focus, so
 * nothing is sent to an outside geocoder. Press / to jump here.
 */
export function PlaceSearch({
  sites,
  onSite,
  onPlace,
}: {
  sites: readonly FinderSite[];
  onSite: (site: FinderSite) => void;
  onPlace: (place: Place) => void;
}) {
  const { places, zips, status, loadPlaces, loadZips } = usePlaces();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<{ key: string; label: string } | null>(null);
  const [controller] = useState(() => createComboboxController());
  useShortcut("/", () => controller.focus(), { description: "Search sites and places" });

  const siteIndex = useMemo(
    () =>
      sites
        .filter((site) => site.name)
        .map((site) => ({ site, name: fold(site.name!), city: fold(site.city ?? "") }))
        .sort((a, b) => Number(b.site.truck) - Number(a.site.truck)),
    [sites],
  );

  const results = useMemo(() => {
    const text = query.trim();
    const found: { sites: Result[]; places: Result[] } = { sites: [], places: [] };
    if (!text) return found;
    found.sites = searchSites(siteIndex, text).map((site) => ({
      key: `site:${site.id}`,
      label: site.name!,
      detail: [site.city, site.state].filter(Boolean).join(", "),
      site,
    }));
    const digits = text.replace(/\s/g, "");
    const matches = /^\d+$/.test(digits)
      ? zips
        ? searchZips(zips, digits.slice(0, 5), LIMIT)
        : []
      : places
        ? searchPlaces(places, parsePlaceQuery(text, STATE_CODES, STATE_BY_NAME), LIMIT)
        : [];
    found.places = matches.map((place) => ({ key: place.key, label: place.label, detail: "", place }));
    return found;
  }, [query, siteIndex, places, zips]);

  const waitingForZips = /^\d/.test(query.trim()) && !zips;
  const loading = (status === "loading" && !/^\d/.test(query.trim())) || waitingForZips;

  return (
    <Combobox
      controller={controller}
      filter={false}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        if (/^\s*\d/.test(next)) loadZips();
      }}
      value={chosen?.key ?? null}
      onValueChange={(next) => {
        const key = typeof next === "string" ? next : null;
        const result = key
          ? [...results.sites, ...results.places].find((item) => item.key === key)
          : undefined;
        setChosen(result ? { key: result.key, label: result.label } : null);
        if (result?.site) onSite(result.site);
        else if (result?.place) onPlace(result.place);
      }}
      itemToLabel={(key) =>
        key === chosen?.key
          ? chosen.label
          : ([...results.sites, ...results.places].find((item) => item.key === key)?.label ?? "")
      }
      status={loading ? "loading" : status === "error" ? "error" : "idle"}
    >
      <ComboboxLabel className="sr-only">Find a site, city or ZIP code</ComboboxLabel>
      <div className="relative">
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5L14 14" />
        </svg>
        <ComboboxInput
          placeholder="Site, city or ZIP code"
          className="h-10 pr-16 pl-9"
          onFocus={loadPlaces}
          onPointerDown={loadPlaces}
        />
        {query ? null : (
          <kbd
            aria-hidden
            className="note pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 border border-line-strong px-1 py-0.5 text-ink-3 md:block"
          >
            /
          </kbd>
        )}
        <ComboboxClear aria-label="Clear search" className="absolute top-1.5 right-1.5">
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="size-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </ComboboxClear>
      </div>
      <ComboboxContent>
        <ComboboxStatus>
          {(state) =>
            state.status === "error"
              ? "Places could not load. Site names still work."
              : state.loading
                ? "Loading places"
                : null
          }
        </ComboboxStatus>
        <ComboboxEmpty>
          {(state) =>
            state.empty && !state.loading && query.trim()
              ? "No site or place by that name. Try a city, a ZIP code or part of a site name."
              : null
          }
        </ComboboxEmpty>
        <ComboboxList>
          {results.sites.length ? (
            <ComboboxGroup>
              <ComboboxGroupLabel>Sites</ComboboxGroupLabel>
              {results.sites.map((result) => (
                <ComboboxItem key={result.key} value={result.key} label={result.label}>
                  <SiteMark site={result.site!} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{result.label}</span>
                    <span className="block truncate text-[0.8125rem] text-ink-3">{result.detail}</span>
                  </span>
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          ) : null}
          {results.places.length ? (
            <ComboboxGroup>
              <ComboboxGroupLabel>Places</ComboboxGroupLabel>
              {results.places.map((result) => (
                <ComboboxItem key={result.key} value={result.key} label={result.label}>
                  <span aria-hidden className="grid size-3.5 shrink-0 place-items-center">
                    <span className="size-2 border border-ink-3" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{result.label}</span>
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          ) : null}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
