"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SiteDetails } from "@/components/finder/site-details";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { hasMegawatt } from "@/lib/data/stats";
import type { Station } from "@/lib/data/types";
import { formatPower, plural } from "@/lib/format";
import { BASEMAP, MAP_WORKER_URL } from "@/lib/map/basemap";
import { useMediaQuery } from "@/lib/use-media-query";

type ClassFilter = "trucks" | "hd";

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function toGeoJson(sites: Station[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: sites.map((site) => ({
      type: "Feature",
      id: site.id,
      geometry: { type: "Point", coordinates: [site.lng, site.lat] },
      properties: {
        id: site.id,
        heavy: site.vehicleClass === "HD",
        planned: site.status !== "E",
        megawatt: hasMegawatt(site),
      },
    })),
  };
}

/** Writes the selected site into the address bar so the view can be shared and reloaded. */
function writeSite(id: number | null) {
  const params = new URLSearchParams(window.location.search);
  if (id) params.set("site", String(id));
  else params.delete("site");
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname,
  );
}

/** The interactive map of truck charging sites, with a list beside it and a details drawer. */
export function Finder({ sites }: { sites: Station[] }) {
  const selectedId = Number(useSearchParams().get("site")) || null;
  const [filter, setFilter] = useState<ClassFilter>("trucks");
  const [ready, setReady] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const wide = useMediaQuery("(min-width: 768px)", true);

  const visible = useMemo(
    () =>
      sites
        .filter((site) => filter === "trucks" || site.vehicleClass === "HD")
        .sort(
          (a, b) =>
            Number(b.vehicleClass === "HD") - Number(a.vehicleClass === "HD") ||
            Number(a.status !== "E") - Number(b.status !== "E") ||
            b.ports - a.ports,
        ),
    [sites, filter],
  );
  const selected = useMemo(() => sites.find((site) => site.id === selectedId) ?? null, [sites, selectedId]);

  // Keep showing the last site while the drawer slides shut.
  const [shown, setShown] = useState<Station | null>(selected);
  if (selected && selected !== shown) setShown(selected);

  const select = useCallback((id: number | null) => writeSite(id), []);

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;

    void (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !container.current) return;
      maplibre.setWorkerUrl(MAP_WORKER_URL);
      map = new maplibre.Map({
        container: container.current,
        style: BASEMAP.style,
        bounds: BASEMAP.bounds,
        fitBoundsOptions: { padding: 32 },
        attributionControl: { compact: true },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

      const paper = token("--paper");
      const color: ExpressionSpecification = ["case", ["get", "heavy"], token("--hd"), token("--md")];
      const radius: ExpressionSpecification = ["case", ["get", "megawatt"], 10, ["get", "heavy"], 8, 5];

      map.on("load", () => {
        if (!map) return;
        map.addSource("sites", { type: "geojson", data: toGeoJson([]) });
        map.addLayer({
          id: "sites",
          type: "circle",
          source: "sites",
          layout: { "circle-sort-key": ["case", ["get", "heavy"], 2, 1] },
          paint: {
            "circle-radius": radius,
            "circle-color": ["case", ["get", "planned"], paper, color],
            "circle-stroke-color": ["case", ["get", "planned"], color, paper],
            "circle-stroke-width": 2,
          },
        });
        map.addLayer({
          id: "site-selected",
          type: "circle",
          source: "sites",
          filter: ["==", ["get", "id"], -1],
          paint: {
            "circle-radius": ["+", radius, 6],
            "circle-color": "transparent",
            "circle-stroke-color": token("--ink"),
            "circle-stroke-width": 2.5,
          },
        });
        map.on("click", "sites", (event) => {
          const id = event.features?.[0]?.properties?.id;
          if (typeof id === "number") select(id);
        });
        map.on("mouseenter", "sites", () => (map!.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", "sites", () => (map!.getCanvas().style.cursor = ""));
        mapRef.current = map;
        setReady(true);
      });
    })();

    return () => {
      cancelled = true;
      mapRef.current = null;
      map?.remove();
    };
  }, [select]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("sites") as GeoJSONSource | undefined)?.setData(toGeoJson(visible));
  }, [ready, visible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter("site-selected", ["==", ["get", "id"], selected?.id ?? -1]);
    if (selected) {
      map.easeTo({ center: [selected.lng, selected.lat], zoom: Math.max(map.getZoom(), 9), duration: 600 });
    }
  }, [ready, selected]);

  return (
    <div className="grid h-[calc(100dvh-3.5rem-1px)] min-h-[32rem] md:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col border-r border-line md:flex">
        <div className="border-b border-line p-4">
          <h1 className="text-lg font-bold tracking-tight">Truck charging sites</h1>
          <SegmentedControl
            aria-label="Sites to show"
            className="mt-3"
            value={filter}
            onValueChange={(next) => {
              if (next) setFilter(next as ClassFilter);
            }}
          >
            <SegmentedItem value="trucks">Medium- and heavy-duty</SegmentedItem>
            <SegmentedItem value="hd">Heavy-duty</SegmentedItem>
          </SegmentedControl>
          <p className="num mt-3 text-sm text-ink-2">{plural(visible.length, "site")} in federal records</p>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {visible.map((site) => (
            <li key={site.id} className="border-b border-line">
              <button
                type="button"
                onClick={() => select(site.id)}
                aria-current={site.id === selectedId || undefined}
                className="grid w-full grid-cols-[auto_1fr] gap-x-3 px-4 py-3 text-left hover:bg-panel aria-[current]:bg-panel"
              >
                <span
                  aria-hidden
                  className={cx(
                    "mt-1.5 size-3 rounded-full",
                    site.vehicleClass === "HD" ? "border-hd" : "border-md",
                    site.status === "E"
                      ? site.vehicleClass === "HD"
                        ? "bg-hd"
                        : "bg-md"
                      : "border-2 bg-paper",
                  )}
                />
                <span>
                  <span className="block leading-snug font-semibold">{site.name}</span>
                  <span className="num block text-sm text-ink-2">
                    {site.city}, {site.state}. {formatPower(site.maxKw)}, {plural(site.ports, "port")}
                    {site.status === "P" ? ", planned" : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* MapLibre sets position: relative on its container, so size it with height, not inset. */}
      <div className="h-full min-h-0 bg-land">
        <div
          ref={container}
          className="size-full"
          aria-label="Map of truck charging sites"
          role="application"
        />
      </div>

      <Drawer
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) select(null);
        }}
        side={wide ? "right" : "bottom"}
        modal={false}
      >
        <DrawerContent className="md:mt-[calc(3.5rem+1px)] md:h-[calc(100dvh-3.5rem-1px)]">
          {shown ? (
            <>
              <div className="flex items-start justify-between gap-3 p-5 pb-3">
                <div>
                  <DrawerTitle>{shown.name}</DrawerTitle>
                  <DrawerDescription className="mt-1">
                    {shown.city}, {shown.state}
                  </DrawerDescription>
                </div>
                <DrawerClose aria-label="Close site details">
                  <svg
                    aria-hidden
                    viewBox="0 0 16 16"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  >
                    <path d="M3 3l10 10M13 3L3 13" />
                  </svg>
                </DrawerClose>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
                <SiteDetails site={shown} />
              </div>
            </>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
