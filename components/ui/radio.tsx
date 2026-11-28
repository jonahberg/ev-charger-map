import { Radio as Item, RadioGroup as Group, RadioIndicator } from "@ui-sdk/react/radio";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** One choice from a short list. Arrow keys move the selection; the group is one tab stop. */
export function RadioGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return <Group className={withClass("flex flex-col", className)} {...props} />;
}

/** A square radio with a filled square when checked. Put it in a label with its text. */
export function Radio({ className, ...props }: Omit<ComponentProps<typeof Item>, "children">) {
  return (
    <Item
      className={withClass(
        "grid size-3.5 shrink-0 cursor-default place-items-center border border-line-strong bg-paper transition-colors data-checked:border-ink data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioIndicator className="size-1.5 bg-ink" />
    </Item>
  );
}
