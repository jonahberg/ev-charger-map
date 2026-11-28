import {
  Combobox as Root,
  ComboboxClear as Clear,
  ComboboxContent as Content,
  ComboboxEmpty as Empty,
  ComboboxGroup as Group,
  ComboboxGroupLabel as GroupLabel,
  ComboboxInput as Input,
  ComboboxItem as Item,
  ComboboxItemIndicator as ItemIndicator,
  ComboboxLabel as Label,
  ComboboxList as List,
  ComboboxStatus as Status,
  ComboboxTrigger as Trigger,
} from "@ui-sdk/react/combobox";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A text field that filters a list of choices. Compose it from the parts
 * below; pass `filter={false}` when the caller ranks results itself.
 */
export const Combobox = Root;
export { createComboboxController } from "@ui-sdk/react/combobox";
export const ComboboxList = List;
export const ComboboxGroup = Group;

export function ComboboxLabel({ className, ...props }: ComponentProps<typeof Label>) {
  return <Label className={withClass("note text-ink-3", className)} {...props} />;
}

export function ComboboxInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      className={withClass(
        "h-9 w-full min-w-0 border border-line-strong bg-paper px-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 hover:border-ink-3 focus:border-ink data-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function ComboboxTrigger({ className, ...props }: ComponentProps<typeof Trigger>) {
  return (
    <Trigger
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center text-ink-3 hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function ComboboxClear({ className, ...props }: ComponentProps<typeof Clear>) {
  return (
    <Clear
      className={withClass(
        "grid size-7 shrink-0 cursor-default place-items-center text-ink-3 hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function ComboboxContent({ className, ...props }: ComponentProps<typeof Content>) {
  return (
    <Content
      sideOffset={4}
      className={withClass(
        "max-h-[min(26rem,var(--available-height))] w-(--anchor-width) min-w-64 overflow-y-auto border border-line-strong bg-panel p-1 text-ink transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function ComboboxGroupLabel({ className, ...props }: ComponentProps<typeof GroupLabel>) {
  return <GroupLabel className={withClass("note px-2.5 pt-2.5 pb-1.5 text-ink-3", className)} {...props} />;
}

export function ComboboxItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "flex cursor-default items-center gap-2.5 px-2.5 py-2 text-sm text-ink data-disabled:opacity-50 data-highlighted:bg-line",
        className,
      )}
      {...props}
    />
  );
}

export const ComboboxItemIndicator = ItemIndicator;

export function ComboboxEmpty({ className, ...props }: ComponentProps<typeof Empty>) {
  return <Empty className={withClass("px-2.5 py-2 text-sm text-ink-2 empty:hidden", className)} {...props} />;
}

export function ComboboxStatus({ className, ...props }: ComponentProps<typeof Status>) {
  return (
    <Status className={withClass("px-2.5 py-2 text-sm text-ink-2 empty:hidden", className)} {...props} />
  );
}
