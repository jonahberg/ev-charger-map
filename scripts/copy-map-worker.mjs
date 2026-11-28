/**
 * MapLibre runs its heavy work in a web worker loaded from a URL. The bundler
 * does not emit that file, so copy it out of node_modules into public/ before
 * dev and build. public/vendor is generated; do not commit or edit it.
 */
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/vendor/maplibre-gl-worker.mjs");
