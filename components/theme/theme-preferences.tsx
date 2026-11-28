"use client";

import { useEffect, type ReactNode } from "react";
import { colorScheme } from "@/components/theme/color-scheme";
import { Preferences } from "@/components/ui/preferences";

/**
 * Applies the saved theme to <html> before the first paint (Preferences
 * renders the script on the server), and keeps the browser's toolbar color,
 * <meta name="theme-color">, on the page color of the theme in use.
 */
export function ThemePreferences({ children }: { children: ReactNode }) {
  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => {
      // A frame later, the attribute and the tokens it switches have applied.
      requestAnimationFrame(() => {
        const color = getComputedStyle(document.documentElement).backgroundColor;
        for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
          meta.content = color;
        }
      });
    };
    sync();
    system.addEventListener("change", sync);
    const stop = colorScheme.subscribe(sync);
    return () => {
      system.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return <Preferences preferences={[colorScheme]}>{children}</Preferences>;
}
