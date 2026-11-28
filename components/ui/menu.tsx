import {
  Menu as Root,
  MenuContent as Content,
  MenuGroup as Group,
  MenuGroupLabel as GroupLabel,
  MenuItem as Item,
  MenuSeparator as Separator,
  MenuTrigger as Trigger,
} from "@ui-sdk/react/menu";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** Actions from a button. Handle `onAction` on the menu, or `onSelect` on an item. */
export const Menu = Root;
export const MenuTrigger = Trigger;
export const MenuGroup = Group;

export function MenuContent({ className, ...props }: ComponentProps<typeof Content>) {
  return (
    <Content
      sideOffset={4}
      className={withClass(
        "min-w-60 border border-line-strong bg-panel p-1 text-ink transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function MenuItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "flex cursor-default items-center justify-between gap-4 px-2.5 py-2 text-sm text-ink outline-none data-disabled:opacity-50 data-highlighted:bg-line",
        className,
      )}
      {...props}
    />
  );
}

export function MenuGroupLabel({ className, ...props }: ComponentProps<typeof GroupLabel>) {
  return <GroupLabel className={withClass("note px-2.5 pt-2 pb-1.5 text-ink-3", className)} {...props} />;
}

export function MenuSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return <Separator className={withClass("-mx-1 my-1 h-px bg-line-strong", className)} {...props} />;
}
