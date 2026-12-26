import { Toggle as Item, ToggleGroup as Group } from "@ui-sdk/react/toggle";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * `joined`: a compact row of toggles sharing one border. `chips`: separate
 * full-height buttons with gaps between them, for filters that carry a count.
 * Pass the same variant to the group and to each toggle.
 */
type Variant = "joined" | "chips";

const GROUP: Record<Variant, string> = {
  joined: "inline-flex max-w-full rounded-md border border-line-strong",
  chips: "flex flex-wrap gap-2",
};

const ITEM: Record<Variant, string> = {
  joined:
    "h-8 border-l border-line-strong px-2.5 text-sm whitespace-nowrap text-ink-2 first:rounded-l-[5px] last:rounded-r-[5px] first:border-l-0 hover:text-ink data-pressed:bg-ink data-pressed:text-paper",
  chips:
    "inline-flex h-11 items-center gap-2 border border-line-strong bg-panel px-3 text-[0.9375rem] whitespace-nowrap text-ink hover:border-ink-3 data-pressed:border-ink data-pressed:bg-ink data-pressed:font-semibold data-pressed:text-paper",
};

/**
 * A row of toggles sharing one value. Set `multiple` to let several stay
 * pressed. Give the group an accessible name.
 */
export function ToggleGroup({
  className,
  variant = "joined",
  ...props
}: ComponentProps<typeof Group> & { variant?: Variant }) {
  return <Group className={withClass(GROUP[variant], className)} {...props} />;
}

export function Toggle({
  className,
  variant = "joined",
  ...props
}: ComponentProps<typeof Item> & { variant?: Variant }) {
  return (
    <Item
      className={withClass(
        `cursor-default transition-colors data-disabled:opacity-50 ${ITEM[variant]}`,
        className,
      )}
      {...props}
    />
  );
}
