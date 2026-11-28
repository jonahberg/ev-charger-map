import {
  Tabs as Root,
  TabsIndicator as Indicator,
  TabsList as List,
  TabsPanel as Panel,
  TabsTab as Tab,
} from "@ui-sdk/react/tabs";
import type { ComponentProps, ReactNode } from "react";
import { withClass } from "@/lib/cx";

/**
 * Panels that share one space, one shown at a time. Give the list an
 * aria-label and each tab the `value` of its panel.
 */
export const Tabs = Root;

/** A compact row of tabs with an ink bar under the selected one. */
export function TabsList({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof List>, "children"> & { children: ReactNode }) {
  return (
    <List className={withClass("relative inline-flex gap-5", className)} {...props}>
      {children}
      <Indicator className="pointer-events-none absolute bottom-0 left-(--active-tab-left) h-px w-(--active-tab-width) bg-ink transition-[left,width] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
    </List>
  );
}

export function TabsTab({ className, ...props }: ComponentProps<typeof Tab>) {
  return (
    <Tab
      className={withClass(
        "note cursor-default py-2 text-ink-3 transition-colors outline-none hover:text-ink focus-visible:text-ink data-selected:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: ComponentProps<typeof Panel>) {
  return <Panel className={withClass("outline-none", className)} {...props} />;
}
