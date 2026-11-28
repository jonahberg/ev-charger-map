import {
  SegmentedControl as Root,
  SegmentedControlIndicator,
  SegmentedControlItem as Item,
} from "@ui-sdk/react/segmented-control";
import type { ComponentProps, ReactNode } from "react";
import { withClass } from "@/lib/cx";

type Variant = "bar" | "tabs";
type RootProps = Omit<ComponentProps<typeof Root>, "children"> & { children: ReactNode; variant?: Variant };

const ROOT: Record<Variant, string> = {
  bar: "relative isolate inline-flex max-w-full flex-wrap border border-line-strong data-[orientation=vertical]:flex-col",
  tabs: "relative isolate grid w-full grid-flow-row sm:auto-cols-fr sm:grid-flow-col",
};
const INDICATOR: Record<Variant, string> = {
  bar: "bg-ink",
  tabs: "border border-ink",
};
const ITEM: Record<Variant, string> = {
  bar: "min-h-9 px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-2 hover:text-ink data-checked:text-paper",
  tabs: "group border-line-strong px-4 py-3.5 text-left text-ink-2 hover:text-ink data-checked:text-ink max-sm:border-t max-sm:first-of-type:border-t-0 sm:border-l sm:first-of-type:border-l-0",
};

/**
 * A row of mutually exclusive choices with a sliding indicator.
 * `bar` is a compact switch; `tabs` is a row of wide cells for richer labels.
 * Give it an aria-label (or wrap it in a Field) and one SegmentedItem per choice.
 */
export function SegmentedControl({ className, children, variant = "bar", ...props }: RootProps) {
  return (
    <Root className={withClass(ROOT[variant], className)} {...props}>
      <SegmentedControlIndicator
        className={`pointer-events-none absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none ${
          variant === "bar" ? "-z-1" : "z-1"
        } ${INDICATOR[variant]}`}
      />
      {children}
    </Root>
  );
}

export function SegmentedItem({
  className,
  variant = "bar",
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
