import {
  Command as Root,
  CommandEmpty as Empty,
  CommandGroup as Group,
  CommandGroupLabel as GroupLabel,
  CommandInput as Input,
  CommandItem as Item,
  CommandItemIcon as ItemIcon,
  CommandItemText as ItemText,
  CommandList as List,
  CommandSeparator as Separator,
  CommandShortcut as Shortcut,
  CommandStatus as Status,
  createCommandController,
} from "@ui-sdk/react/command";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

export type { CommandData, CommandDataItem } from "@ui-sdk/react/command";

/**
 * A search field over a list of commands. Put it in a Dialog for a command
 * palette. Give CommandInput an aria-label and each CommandItem a unique value;
 * `onAction` on Command receives the value of the command that ran.
 */
export const Command = Root;
export { createCommandController };

export function CommandInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      className={withClass(
        "h-12 min-w-0 flex-1 bg-transparent text-[1.0625rem] text-ink outline-none placeholder:text-ink-3",
        className,
      )}
      {...props}
    />
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof List>) {
  return (
    <List
      className={withClass("min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 scroll-py-2", className)}
      {...props}
    />
  );
}

export function CommandGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return <Group className={withClass("py-1", className)} {...props} />;
}

export function CommandGroupLabel({ className, ...props }: ComponentProps<typeof GroupLabel>) {
  return (
    <GroupLabel className={withClass("px-3 pt-2 pb-1 text-sm font-semibold text-ink-3", className)} {...props} />
  );
}

export function CommandItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "flex cursor-default items-center gap-3 px-3 py-2 text-[0.9375rem] text-ink no-underline outline-none data-disabled:opacity-50 data-highlighted:bg-panel data-pending:opacity-70",
        className,
      )}
      {...props}
    />
  );
}

export function CommandItemIcon({ className, ...props }: ComponentProps<typeof ItemIcon>) {
  return (
    <ItemIcon
      className={withClass("grid size-5 shrink-0 place-items-center text-ink-3 [&_svg]:size-4", className)}
      {...props}
    />
  );
}

/** The command's label, with the letters the search matched marked. */
export function CommandItemText({ className, ...props }: ComponentProps<typeof ItemText>) {
  return (
    <ItemText
      className={withClass("[&_mark]:bg-transparent [&_mark]:font-bold [&_mark]:text-inherit", className)}
      {...props}
    />
  );
}

export function CommandShortcut({ className, ...props }: ComponentProps<typeof Shortcut>) {
  return <Shortcut className={withClass("num ml-auto text-xs text-ink-3", className)} {...props} />;
}

export function CommandSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return <Separator className={withClass("my-1 h-px bg-line", className)} {...props} />;
}

export function CommandEmpty({ className, ...props }: ComponentProps<typeof Empty>) {
  return <Empty className={withClass("px-5 py-6 text-[0.9375rem] text-ink-2", className)} {...props} />;
}

export function CommandStatus({ className, ...props }: ComponentProps<typeof Status>) {
  return <Status className={withClass("px-5 py-2 text-sm text-ink-2", className)} {...props} />;
}
