/**
 * Preferences writes each preference to its data-* attribute (global ones on
 * <html>) and, on the server, an inline script that applies saved values
 * before the first paint. Render it once at the top of <body>.
 * usePreference reads a preference's state; it renders the server's value
 * while hydrating and the saved one right after.
 */
export { Preferences, usePreference } from "@ui-sdk/react/preferences";
