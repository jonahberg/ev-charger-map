import { Toggle as Item, ToggleGroup as Group } from "@ui-sdk/react/toggle";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A row of toggles sharing one value, joined by hairlines. Set `multiple` to
 * let several stay pressed. Give the group an accessible name.
 */
export function ToggleGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return (
    <Group className={withClass("inline-flex max-w-full border border-line-strong", className)} {...props} />
  );
}

export function Toggle({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "h-8 cursor-default border-l border-line-strong px-2.5 text-sm whitespace-nowrap text-ink-2 transition-colors first:border-l-0 hover:text-ink data-disabled:opacity-50 data-pressed:bg-ink data-pressed:text-paper",
        className,
      )}
      {...props}
    />
  );
}
