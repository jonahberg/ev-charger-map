"use client";

import { useEffect, type ReactNode } from "react";
import { colorScheme } from "@/components/theme/color-scheme";
import { Preferences } from "@/components/ui/preferences";

/**
 * Applies the saved theme to <html> before the first paint, and keeps the
 * browser's toolbar color (<meta name="theme-color">) on the theme in use.
 * The viewport export gives one meta per prefers-color-scheme; when the
 * reader picks a theme other than the system's, both follow the page.
 */
export function ThemePreferences({ children }: { children: ReactNode }) {
  useEffect(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const original = metas.map((meta) => meta.content);
    const sync = () => {
      const { value } = colorScheme.get();
      // Wait a frame so the attribute, and the tokens it switches, have landed.
      requestAnimationFrame(() => {
        const paper = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
        metas.forEach((meta, index) => {
          meta.content = value === "system" || !paper ? original[index] : paper;
        });
      });
    };
    sync();
    return colorScheme.subscribe(sync);
  }, []);

  return <Preferences preferences={[colorScheme]}>{children}</Preferences>;
}
