"use client";

import { announce } from "@ui-sdk/core";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { Button } from "./button";

type State = "idle" | "copied" | "failed";

/**
 * A square button that copies `text` to the clipboard, says "Copied" for two
 * seconds and announces it to screen readers. If the browser refuses, it says
 * so, and the text stays on the page to select by hand.
 */
export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<State>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      announce("Copied");
    } catch {
      setState("failed");
      announce("Could not copy. Select the text and copy it by hand.");
    }
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={copy}
      aria-label={label}
      pendingAnnouncement=""
      className={cx("note min-w-[5.5rem] shrink-0 data-[copy=copied]:border-ink", className)}
      data-copy={state}
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Not copied" : "Copy"}
    </Button>
  );
}
