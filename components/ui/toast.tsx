import {
  createToaster,
  Toast,
  ToastClose,
  ToastDescription,
  ToastRegion as Region,
  ToastTitle,
  type Toaster,
} from "@ui-sdk/react/toast";
import type { ComponentProps } from "react";

export { createToaster, type Toaster };

/**
 * Where a toaster's notices appear: a hairline-framed stack at the bottom of
 * the screen. Each notice shows its title, description and a close button.
 * Mount one region per toaster.
 */
export function ToastRegion(props: Omit<ComponentProps<typeof Region>, "children">) {
  return (
    <Region side="bottom" align="end" className="m-4 w-[22rem] max-w-[calc(100vw-2rem)]" {...props}>
      {() => (
        <Toast className="flex items-start gap-3 border border-line-strong bg-panel py-3 pr-2 pl-4 text-sm text-ink transition-[opacity,translate] duration-200 select-none data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 data-[type=error]:border-ink-2 motion-reduce:transition-none">
          <span className="min-w-0 flex-1">
            <ToastTitle className="block font-medium" />
            <ToastDescription className="mt-0.5 block break-words text-ink-2 empty:hidden" />
          </span>
          <ToastClose
            aria-label="Dismiss"
            className="grid size-6 shrink-0 cursor-default place-items-center text-ink-3 hover:text-ink"
          >
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </ToastClose>
        </Toast>
      )}
    </Region>
  );
}
