import {
  SegmentedControl as Root,
  SegmentedControlIndicator,
  SegmentedControlItem as Item,
} from "@ui-sdk/react/segmented-control";
import type { ComponentProps, ReactNode } from "react";
import { withClass } from "@/lib/cx";

type RootProps = Omit<ComponentProps<typeof Root>, "children"> & { children: ReactNode };

/**
 * A row of mutually exclusive choices with a sliding indicator.
 * Give it an aria-label (or wrap it in a Field) and one SegmentedItem per choice.
 */
export function SegmentedControl({ className, children, ...props }: RootProps) {
  return (
    <Root
      className={withClass(
        "relative isolate inline-flex max-w-full rounded-lg border border-line bg-panel p-1 data-[orientation=vertical]:flex-col",
        className,
      )}
      {...props}
    >
      <SegmentedControlIndicator className="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-1 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-md bg-paper shadow-[0_0_0_1px_var(--line-strong)] transition-[top,left,width,height] duration-200 data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
      {children}
    </Root>
  );
}

export function SegmentedItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "cursor-default rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-ink-2 outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-sign data-checked:text-ink data-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
