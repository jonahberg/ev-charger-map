"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapGeoJSONFeature,
  PointLike,
  StyleSpecification,
} from "maplibre-gl";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { createTooltipController, Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { STATUS_LABEL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import type { Bounds } from "@/lib/finder/sort";
import type { MapView } from "@/lib/finder/state";
import type { FinderSite } from "@/lib/finder/types";
import { formatPower, plural } from "@/lib/format";
import { BASEMAP, currentScheme, MAP_WORKER_URL, type ColorScheme } from "@/lib/map/basemap";
import { MARK_PX, markImages, markSize } from "@/lib/map/marks";
import { readTokens, themeStyle } from "@/lib/map/theme";

export interface MapMove {
  bounds: Bounds;
  view: MapView;
}

export interface FinderMapHandle {
  /** `right`: pixels of the map hidden behind a sheet on the right, to center beside it. */
  flyTo(lng: number, lat: number, zoom?: number, right?: number): void;
  fitTo(bounds: Bounds, maxZoom?: number): void;
  showUser(lng: number, lat: number): void;
  view(): MapMove | null;
}

interface Props {
  ref?: Ref<FinderMapHandle>;
  trucks: readonly FinderSite[];
  context: readonly FinderSite[] | null;
  selected: FinderSite | null;
  hovered: FinderSite | null;
  /** List numbers, drawn as a badge beside the hovered and selected marks. */
  numbers: ReadonlyMap<number, number>;
  /** Where to open: a saved view, else the selected site, else the lower 48. */
  initialView: MapView | null;
  /** Pixels of the map hidden behind a sheet at the bottom. */
  bottomInset: number;
  lookup: (id: number) => FinderSite | undefined;
  onSelect: (id: number) => void;
  onHover: (id: number | null) => void;
  onMove: (move: MapMove) => void;
  onReady: () => void;
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

function siteFeatures(sites: readonly FinderSite[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: sites.map((site) => {
      const size = markSize(site);
      return {
        type: "Feature",
        id: site.id,
        geometry: { type: "Point", coordinates: [site.lng, site.lat] },
        properties: {
          id: site.id,
          image: `cf-${size}${site.status === "P" ? "-planned" : ""}`,
          rank: size === "md" ? 1 : 2,
        },
      };
    }),
  };
}

function dotFeatures(sites: readonly FinderSite[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: sites.map((site) => ({
      type: "Feature",
      id: site.id,
      geometry: { type: "Point", coordinates: [site.lng, site.lat] },
      properties: { id: site.id },
    })),
  };
}

function focusFeatures(
  selected: FinderSite | null,
  hovered: FinderSite | null,
  numbers: ReadonlyMap<number, number>,
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  // A site that is not a truck site may be selected while the gray dots are hidden
  // (a shared link, say); draw its dot so the ring has something to ring.
  if (selected && !selected.truck) {
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [selected.lng, selected.lat] },
      properties: { image: "cf-dot", n: null },
    });
  }
  for (const [site, kind] of [
    [hovered, "hover"],
    [selected, "selected"],
  ] as const) {
    if (!site || (kind === "hover" && site.id === selected?.id)) continue;
    const size = markSize(site);
    const offset = Math.round(MARK_PX[size] / 2 + 13);
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [site.lng, site.lat] },
      properties: {
        image: `cf-${kind}-${size}`,
        n: numbers.get(site.id) ?? null,
        // Badge center, up and to the right of the mark: pixels for the icon, ems (10 px) for the text.
        iconOffset: [offset, -offset],
        textOffset: [offset / 10, -offset / 10],
      },
    });
  }
  return { type: "FeatureCollection", features };
}

function boundsOf(map: MapLibreMap): Bounds {
  const bounds = map.getBounds();
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];
}

function tooltipText(site: FinderSite): { title: string; detail: string } {
  const place = [site.city, site.state].filter(Boolean).join(", ");
  const power = site.maxKw ? `up to ${formatPower(site.maxKw)}` : "power not reported";
  const status = site.status === "E" ? "" : `, ${STATUS_LABEL[site.status].toLowerCase()}`;
  return {
    title: site.name ?? place,
    detail: `${VEHICLE_CLASS_LABEL[site.vehicleClass ?? "none"]}${status}. ${power[0].toUpperCase()}${power.slice(1)}, ${plural(site.ports, "port")}.${site.name && place ? ` ${place}.` : ""}`,
  };
}

/**
 * The MapLibre map: the basemap in the page's color scheme, the gray context
 * dots, square truck marks on top, rings for the hovered and selected site,
 * and a tooltip on hover. Data flows in through props; it reports moves,
 * hovers and clicks back up.
 */
export function FinderMap({
  ref,
  trucks,
  context,
  selected,
  hovered,
  numbers,
  initialView,
  bottomInset,
  lookup,
  onSelect,
  onHover,
  onMove,
  onReady,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [tooltip] = useState(() => createTooltipController<number>());
  const [failed, setFailed] = useState(false);

  // Latest data and callbacks, read by MapLibre event handlers and after a style swap.
  const data = useRef({ trucks, context, selected, hovered, numbers, user: null as [number, number] | null });
  const handlers = useRef({ lookup, onSelect, onHover, onMove, onReady });
  useLayoutEffect(() => {
    data.current = { ...data.current, trucks, context, selected, hovered, numbers };
    handlers.current = { lookup, onSelect, onHover, onMove, onReady };
  });
  const initial = useRef({ view: initialView, selected, bottomInset });

  const install = useCallback((map: MapLibreMap) => {
    const tokens = readTokens();
    for (const image of markImages(tokens, Math.max(2, Math.ceil(window.devicePixelRatio || 1)))) {
      if (map.hasImage(image.id)) map.removeImage(image.id);
      map.addImage(image.id, image.data, { pixelRatio: image.pixelRatio });
    }
    const { trucks, context, selected, hovered, numbers, user } = data.current;
    map.addSource("cf-context", { type: "geojson", data: context ? dotFeatures(context) : EMPTY });
    map.addSource("cf-sites", { type: "geojson", data: siteFeatures(trucks) });
    map.addSource("cf-focus", { type: "geojson", data: focusFeatures(selected, hovered, numbers) });
    map.addSource("cf-user", {
      type: "geojson",
      data: user
        ? { type: "Feature", geometry: { type: "Point", coordinates: user }, properties: {} }
        : EMPTY,
    });
    map.addLayer({
      id: "cf-context",
      type: "circle",
      source: "cf-context",
      paint: {
        "circle-color": tokens.dust,
        "circle-opacity": 0.9,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 6, 1.8, 9, 2.6, 13, 3.6],
      },
    });
    map.addLayer({
      id: "cf-sites",
      type: "symbol",
      source: "cf-sites",
      layout: {
        "icon-image": ["get", "image"],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["get", "rank"],
      },
    });
    map.addLayer({
      id: "cf-focus",
      type: "symbol",
      source: "cf-focus",
      layout: { "icon-image": ["get", "image"], "icon-allow-overlap": true, "icon-ignore-placement": true },
    });
    // The row's number from the list, in an ink square up and to the right of the mark.
    map.addLayer({
      id: "cf-focus-badge",
      type: "symbol",
      source: "cf-focus",
      filter: ["!=", ["get", "n"], null],
      layout: {
        "icon-image": "cf-badge",
        "icon-offset": ["get", "iconOffset"],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "text-field": ["to-string", ["get", "n"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 10,
        "text-offset": ["get", "textOffset"],
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": tokens.paper },
    });
    map.addLayer({
      id: "cf-user",
      type: "circle",
      source: "cf-user",
      paint: {
        "circle-radius": 5,
        "circle-color": tokens.ink,
        "circle-stroke-color": tokens.paper,
        "circle-stroke-width": 2,
      },
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    let observer: MutationObserver | undefined;
    let media: MediaQueryList | undefined;
    let stopMedia: (() => void) | undefined;

    void (async () => {
      let maplibre: typeof import("maplibre-gl");
      try {
        maplibre = await import("maplibre-gl");
      } catch {
        if (!cancelled) setFailed(true);
        return;
      }
      if (cancelled || !container.current) return;
      maplibre.setWorkerUrl(MAP_WORKER_URL);
      const transformStyle = (_previous: StyleSpecification | undefined, next: StyleSpecification) =>
        themeStyle(next, readTokens());
      let scheme: ColorScheme = currentScheme();
      const { view, selected: focus, bottomInset: inset } = initial.current;
      map = new maplibre.Map({
        container: container.current,
        style: BASEMAP.styles[scheme],
        transformStyle,
        ...(view
          ? { center: [view.lng, view.lat], zoom: view.zoom }
          : focus
            ? { center: [focus.lng, focus.lat], zoom: 9 }
            : {
                bounds: BASEMAP.bounds,
                fitBoundsOptions: { padding: { top: 32, left: 32, right: 32, bottom: 32 + inset } },
              }),
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
      });
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(
        // The tile source's TileJSON supplies the required credit: OpenFreeMap © OpenMapTiles Data from OpenStreetMap.
        new maplibre.AttributionControl({ compact: true }),
        "bottom-right",
      );
      map.setPadding({ top: 0, left: 0, right: 0, bottom: inset });
      // Data can arrive before or after the style: install() reads the latest data when the
      // style loads, and the data effects below write to the sources once they exist.
      mapRef.current = map;

      map.on("style.load", () => install(map!));
      map.on("error", (event) => {
        // Tiles fail now and then; only a failure before the first load leaves the reader with nothing.
        if (!map?.loaded() && /style/i.test(String(event.error?.message))) setFailed(true);
      });
      map.once("load", () => {
        if (cancelled || !map) return;
        handlers.current.onMove({ bounds: boundsOf(map), view: viewOf(map) });
        handlers.current.onReady();
      });
      map.on("moveend", () => {
        if (map) handlers.current.onMove({ bounds: boundsOf(map), view: viewOf(map) });
      });

      // Hover and click: the nearest mark within a few pixels, truck sites before context dots.
      const pick = (point: { x: number; y: number }): MapGeoJSONFeature | undefined => {
        if (!map) return undefined;
        const layers = ["cf-sites", "cf-context"].filter((id) => map!.getLayer(id));
        const box: [PointLike, PointLike] = [
          [point.x - 9, point.y - 9],
          [point.x + 9, point.y + 9],
        ];
        const features = map.queryRenderedFeatures(box, { layers });
        let best: MapGeoJSONFeature | undefined;
        let bestScore = Infinity;
        for (const feature of features) {
          const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates;
          const projected = map.project([lng, lat]);
          const score =
            Math.hypot(projected.x - point.x, projected.y - point.y) +
            (feature.layer.id === "cf-context" ? 6 : 0);
          if (score < bestScore) {
            best = feature;
            bestScore = score;
          }
        }
        return best;
      };
      let hoverId: number | null = null;
      const setHover = (id: number | null, feature?: MapGeoJSONFeature) => {
        if (!map) return;
        map.getCanvas().style.cursor = id ? "pointer" : "";
        if (id === hoverId) return;
        hoverId = id;
        handlers.current.onHover(id);
        if (!id || !feature) {
          tooltip.close();
          return;
        }
        const site = handlers.current.lookup(id);
        if (!site) return;
        const side = MARK_PX[markSize(site)];
        const rect = container.current!.getBoundingClientRect();
        const point = map.project([site.lng, site.lat]);
        tooltip.open({
          payload: id,
          anchor: {
            getBoundingClientRect: () => ({
              x: rect.left + point.x - side / 2,
              y: rect.top + point.y - side / 2,
              width: side,
              height: side,
            }),
          },
        });
      };
      map.on("mousemove", (event) => {
        const feature = pick(event.point);
        const id = feature ? Number(feature.properties.id) : null;
        setHover(id, feature);
      });
      map.on("mouseout", () => setHover(null));
      map.on("movestart", () => {
        tooltip.close();
        hoverId = null;
      });
      map.on("click", (event) => {
        const feature = pick(event.point);
        if (feature) handlers.current.onSelect(Number(feature.properties.id));
      });

      // Swap the basemap when the page's color scheme changes (a theme choice, or the
      // device setting under "System"); install() puts the site layers back after the swap.
      const restyle = () => {
        const next = currentScheme();
        if (!map || next === scheme) return;
        scheme = next;
        map.setStyle(BASEMAP.styles[next], { diff: false, transformStyle });
      };
      observer = new MutationObserver(restyle);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-color-scheme", "class", "style"],
      });
      media = window.matchMedia("(prefers-color-scheme: light)");
      media.addEventListener("change", restyle);
      stopMedia = () => media?.removeEventListener("change", restyle);
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      stopMedia?.();
      mapRef.current = null;
      map?.remove();
    };
  }, [install, tooltip]);

  useEffect(() => {
    (mapRef.current?.getSource("cf-sites") as GeoJSONSource | undefined)?.setData(siteFeatures(trucks));
  }, [trucks]);

  useEffect(() => {
    (mapRef.current?.getSource("cf-context") as GeoJSONSource | undefined)?.setData(
      context ? dotFeatures(context) : EMPTY,
    );
  }, [context]);

  useEffect(() => {
    (mapRef.current?.getSource("cf-focus") as GeoJSONSource | undefined)?.setData(
      focusFeatures(selected, hovered, numbers),
    );
  }, [selected, hovered, numbers]);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.setPadding({ ...map.getPadding(), bottom: bottomInset });
  }, [bottomInset]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo(lng, lat, zoom, right = 0) {
        const map = mapRef.current;
        if (!map) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // `right` keeps the place clear of a sheet open on that side: it lands
        // in the middle of the part of the map still showing.
        map.flyTo({
          center: [lng, lat],
          zoom: zoom ?? Math.max(map.getZoom(), 8),
          offset: [-right / 2, 0],
          duration: reduce ? 0 : 900,
          essential: false,
        });
      },
      fitTo(bounds, maxZoom = 11) {
        const map = mapRef.current;
        if (!map) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        map.fitBounds(
          [
            [bounds[0], bounds[1]],
            [bounds[2], bounds[3]],
          ],
          { padding: 48, maxZoom, duration: reduce ? 0 : 900 },
        );
      },
      showUser(lng, lat) {
        data.current.user = [lng, lat];
        (mapRef.current?.getSource("cf-user") as GeoJSONSource | undefined)?.setData({
          type: "Feature",
          geometry: { type: "Point", coordinates: [lng, lat] },
          properties: {},
        });
      },
      view() {
        const map = mapRef.current;
        return map ? { bounds: boundsOf(map), view: viewOf(map) } : null;
      },
    }),
    [],
  );

  return (
    <div className="finder-map relative h-full min-h-0 bg-land" data-drawer-no-drag>
      {/* MapLibre sets position: relative on its container, so size it with height, not inset. */}
      <div ref={container} className="h-full w-full" aria-label="Map of charging sites" />
      {failed ? (
        <p className="absolute inset-x-4 top-4 border border-line-strong bg-panel px-4 py-3 text-sm text-ink-2">
          The map could not load. The list still works; reload the page to try the map again.
        </p>
      ) : null}
      {/* Hover is the only way to open this; the list and the details sheet carry the same facts. */}
      <Tooltip controller={tooltip} type="description">
        <TooltipContent<number> side="top" sideOffset={8} className="pointer-events-none">
          {(state) => {
            const site = state.payload ? lookup(state.payload) : undefined;
            if (!site) return null;
            const text = tooltipText(site);
            return (
              <>
                <span className="block font-medium">{text.title}</span>
                <span className="num block text-ink-2">{text.detail}</span>
              </>
            );
          }}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

function viewOf(map: MapLibreMap): MapView {
  const center = map.getCenter();
  return { lng: center.lng, lat: center.lat, zoom: map.getZoom() };
}
