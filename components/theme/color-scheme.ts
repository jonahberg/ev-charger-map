import { createColorScheme, createLocalStorage, type ColorSchemeValue } from "@ui-sdk/core";

/**
 * The reader's theme: Dark (the default), Light or System. Saved in local
 * storage and written to <html data-color-scheme> by Preferences, whose
 * inline script applies a saved choice before the first paint.
 *
 * app/globals.css draws dark at :root, so a page with no attribute yet (no
 * script, or before it runs) is dark, which is also the default. Light
 * applies under [data-color-scheme="light"], and under
 * [data-color-scheme="system"] when the device prefers light. The site is
 * prerendered, so it reads no cookie on the server.
 *
 * To change the themes, edit this file and app/globals.css together:
 * - Default theme: set `defaultValue` here, and put that theme's tokens at
 *   :root in globals.css (the no-script, first-paint case).
 * - Which choices people see, and their order: COLOR_SCHEMES. The header
 *   switch, the mobile menu and the command palette all read it.
 * - Token values per theme: the [data-color-scheme="…"] blocks in
 *   globals.css; "system" reuses the light block through the
 *   light-elsewhere variant. Token names stay the same in every theme.
 * - Fixed colors that cannot read tokens: the default page color in
 *   `viewport.themeColor` (app/layout.tsx) and app/manifest.ts, and the
 *   mark in app/icon.svg and app/apple-icon.tsx.
 * Nothing else reads a theme by name: after load the toolbar color follows
 * the page background, and components use tokens.
 */
export const colorScheme = createColorScheme({
  defaultValue: "dark",
  storage: createLocalStorage("chargefleet-color-scheme"),
  global: true,
});

export const COLOR_SCHEMES: { value: ColorSchemeValue; label: string }[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "System" },
];

export function isColorScheme(value: unknown): value is ColorSchemeValue {
  return value === "light" || value === "dark" || value === "system";
}
