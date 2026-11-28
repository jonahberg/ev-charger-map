import {
  Collapsible as Root,
  CollapsiblePanel as Panel,
  CollapsibleTrigger as Trigger,
} from "@ui-sdk/react/collapsible";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** A panel that shows and hides from a trigger. */
export const Collapsible = Root;

/** The row that opens and closes the panel; a chevron turns with it. */
export function CollapsibleTrigger({ className, children, ...props }: ComponentProps<typeof Trigger>) {
  return (
    <Trigger
      className={withClass(
        "group flex w-full cursor-default items-center justify-between gap-3 text-left focus-visible:-outline-offset-2",
        className,
      )}
      {...props}
    >
      {(state) => (
        <>
          {typeof children === "function" ? children(state) : children}
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="size-3.5 shrink-0 text-ink-3 transition-transform duration-150 group-data-open:rotate-180 motion-reduce:transition-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </>
      )}
    </Trigger>
  );
}

export function CollapsiblePanel({ className, ...props }: ComponentProps<typeof Panel>) {
  return <Panel className={withClass("overflow-hidden", className)} {...props} />;
}
