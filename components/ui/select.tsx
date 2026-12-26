import {
  Select as Root,
  SelectContent as Content,
  SelectEmpty as Empty,
  SelectInput as Input,
  SelectItem as Item,
  SelectItemIndicator as ItemIndicator,
  SelectItemText as ItemText,
  SelectLabel as Label,
  SelectList as List,
  SelectTrigger as Trigger,
  SelectValue as Value,
} from "@ui-sdk/react/select";
import type { ComponentProps, ReactNode } from "react";
import { withClass } from "@/lib/cx";

/** Choose one value from a popup list. Compose it from the parts below. */
export const Select = Root;
export const SelectValue = Value;
export const SelectList = List;
export const SelectItemText = ItemText;

export function SelectLabel({ className, ...props }: ComponentProps<typeof Label>) {
  return <Label className={withClass("note text-ink-3", className)} {...props} />;
}

export function SelectTrigger({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Trigger>, "children"> & { children: ReactNode }) {
  return (
    <Trigger
      className={withClass(
        "flex h-9 w-full min-w-0 rounded-md cursor-pointer items-center justify-between gap-2 border border-line-strong bg-paper pr-2 pl-3 text-left text-sm text-ink transition-colors hover:border-ink-3 data-disabled:opacity-50 data-open:border-ink data-placeholder:text-ink-3",
        className,
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-3.5 shrink-0 text-ink-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M4 6l4 4 4-4" />
      </svg>
    </Trigger>
  );
}

export function SelectContent({ className, ...props }: ComponentProps<typeof Content>) {
  return (
    <Content
      sideOffset={4}
      className={withClass(
        "z-50 flex max-h-[min(24rem,var(--available-height))] w-(--anchor-width) min-w-56 rounded-lg flex-col overflow-y-auto border border-line-strong bg-panel p-1 text-ink transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function SelectInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      className={withClass(
        "mb-1 h-8 w-full shrink-0 border border-line-strong bg-paper px-2.5 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-ink",
        className,
      )}
      {...props}
    />
  );
}

export function SelectItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "flex cursor-default items-center gap-2.5 px-2.5 py-2.5 text-sm text-ink data-disabled:opacity-50 data-highlighted:bg-line",
        className,
      )}
      {...props}
    />
  );
}

export function SelectItemIndicator({ className, ...props }: ComponentProps<typeof ItemIndicator>) {
  return <ItemIndicator className={withClass("ml-auto size-1.5 shrink-0 bg-ink", className)} {...props} />;
}

export function SelectEmpty({ className, ...props }: ComponentProps<typeof Empty>) {
  return <Empty className={withClass("px-2.5 py-2 text-sm text-ink-2 empty:hidden", className)} {...props} />;
}
