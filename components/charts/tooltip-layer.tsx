"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { createTooltipController, Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { Swatch } from "./figure";
import type { Tip } from "./tip";

function read(target: EventTarget | null): { element: Element; payload: Tip } | null {
  if (!(target instanceof Element)) return null;
  const element = target.closest("[data-tip]");
  const raw = element?.getAttribute("data-tip");
  if (!element || !raw) return null;
  try {
    return { element, payload: JSON.parse(raw) as Tip };
  } catch {
    return null;
  }
}

/**
 * One shared tooltip for every mark inside it. A mark opts in with a
 * `data-tip` attribute (see `tip()`); hovering it, or focusing it when it is
 * a link, shows the tooltip against it. Every value it shows is also on the
 * page in a label, a list or a table.
 */
export function TooltipLayer({ children, className }: { children: ReactNode; className?: string }) {
  const [controller] = useState(() => createTooltipController<Tip>());

  function show(target: EventTarget | null) {
    const found = read(target);
    if (!found) {
      controller.close();
      return;
    }
    void controller.open({ payload: found.payload, anchor: found.element });
  }

  return (
    <div
      className={cx("min-w-0", className)}
      onPointerOver={(event) => {
        if (event.pointerType !== "touch") show(event.target);
      }}
      onPointerLeave={() => controller.close()}
      onFocus={(event) => show(event.target)}
      onBlur={() => controller.close()}
    >
      {children}
      <Tooltip controller={controller}>
        <TooltipContent<Tip> side="top" sideOffset={8} collisionPadding={12}>
          {(state) => (state.payload ? <TipBody tip={state.payload} /> : null)}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

function TipBody({ tip }: { tip: Tip }) {
  return (
    <div>
      <p className="font-medium">{tip.title}</p>
      {tip.lines?.length ? (
        <ul className="mt-1.5 space-y-1">
          {tip.lines.map((line, index) => (
            <li key={index} className="flex items-baseline gap-2">
              {line.kind ? <Swatch kind={line.kind} className="translate-y-px" /> : null}
              <span className="num font-medium">{line.value}</span>
              {line.label ? <span className="text-ink-2">{line.label}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {tip.note ? <p className="mt-1.5 text-ink-2">{tip.note}</p> : null}
    </div>
  );
}
