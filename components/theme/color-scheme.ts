import { createColorScheme, createLocalStorage, type ColorSchemeValue } from "@ui-sdk/core";

/**
 * The reader's choice of theme: "light", "dark" or "system". Saved in local
 * storage and written to <html data-color-scheme> by Preferences, whose
 * inline script applies a saved choice before the first paint. The site is
 * prerendered, so it reads no cookie: CSS styles "system" (and no attribute
 * at all) with prefers-color-scheme, which is right before any script runs.
 */
export const colorScheme = createColorScheme({
  storage: createLocalStorage("chargefleet-color-scheme"),
  global: true,
});

export const COLOR_SCHEMES: { value: ColorSchemeValue; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function isColorScheme(value: unknown): value is ColorSchemeValue {
  return value === "light" || value === "dark" || value === "system";
}
