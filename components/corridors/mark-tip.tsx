"use client";

import { useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";

interface Tip {
  index: number;
  x: number;
  /** Top and bottom of the mark, relative to the figure. */
  y: number;
  bottom: number;
  width: number;
}

/**
 * Hover and focus tooltips for the marks on a figure. Marks carry
 * `data-tip={index}`; the figure spreads `handlers` on its wrapper and renders
 * `<TipBox>` for the current tip.
 */
export function useMarkTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  const show = (target: EventTarget | null) => {
    const wrapper = ref.current;
    const mark = target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null;
    if (!wrapper || !mark || !wrapper.contains(mark)) {
      setTip(null);
      return;
    }
    const box = wrapper.getBoundingClientRect();
    const rect = mark.getBoundingClientRect();
    setTip({
      index: Number(mark.dataset.tip),
      x: rect.left + rect.width / 2 - box.left,
      y: rect.top - box.top,
      bottom: rect.bottom - box.top,
      width: box.width,
    });
  };

  const handlers = {
    onPointerOver: (event: PointerEvent) => show(event.target),
    onPointerLeave: () => setTip(null),
    onFocus: (event: FocusEvent) => show(event.target),
    onBlur: () => setTip(null),
  };

  return { ref, tip, handlers };
}

/** The tooltip box, above the mark (below it near the top), kept inside the figure. */
export function TipBox({ tip, children }: { tip: Tip; children: ReactNode }) {
  const width = Math.min(260, tip.width - 16);
  const left = Math.min(Math.max(tip.x - width / 2, 8), tip.width - width - 8);
  const below = tip.y < 120;
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-40 border border-line-strong bg-paper px-3 py-2 text-sm"
      style={{
        left,
        width,
        top: below ? tip.bottom + 10 : tip.y - 10,
        transform: below ? undefined : "translateY(-100%)",
      }}
    >
      {children}
    </div>
  );
}
