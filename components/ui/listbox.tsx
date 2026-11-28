import { Listbox as Root, ListboxItem as Item, type ListboxProps } from "@ui-sdk/react/listbox";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * An always-visible list of options with one tab stop: arrow keys move
 * between rows, Enter or a press chooses one. Give it an accessible name.
 */
export function Listbox({ className, ...props }: ListboxProps<string, false>) {
  return <Root<string, false> className={withClass("outline-none", className)} {...props} />;
}

/** A row in a Listbox. Highlighted by keyboard focus, marked when selected. */
export function ListboxItem({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={withClass(
        "relative cursor-default data-highlighted:bg-panel data-selected:bg-panel focus-visible:-outline-offset-2",
        className,
      )}
      {...props}
    />
  );
}
