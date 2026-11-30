import {
  NumberInput as Root,
  NumberInputControl as Control,
  NumberInputGroup as Group,
} from "@ui-sdk/react/number-input";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** A number typed into a box; it commits on Enter or blur, clamped to `min` and `max`. */
export const NumberInput = Root;

/** The box: the input and anything set beside it, such as a unit. */
export function NumberInputGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return (
    <Group
      className={withClass(
        "flex h-10 items-center gap-1.5 border border-line-strong bg-panel px-2.5 text-[0.9375rem] text-ink-2 focus-within:border-ink",
        className,
      )}
      {...props}
    />
  );
}

export function NumberInputControl({ className, ...props }: ComponentProps<typeof Control>) {
  return (
    <Control
      className={withClass("num w-12 min-w-0 bg-transparent text-right text-ink outline-none", className)}
      {...props}
    />
  );
}
