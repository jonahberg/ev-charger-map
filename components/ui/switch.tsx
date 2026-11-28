import { Switch as Root, SwitchThumb } from "@ui-sdk/react/switch";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** An on/off setting: a square track whose thumb slides across. Put it in a label with its text. */
export function Switch({ className, ...props }: Omit<ComponentProps<typeof Root>, "children">) {
  return (
    <Root
      className={withClass(
        "group relative inline-flex h-4 w-7 shrink-0 cursor-default items-center border border-line-strong bg-paper transition-colors data-checked:border-ink data-checked:bg-ink data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchThumb className="ml-[2px] size-2.5 bg-ink-3 transition-[translate,background-color] duration-150 data-checked:translate-x-3 data-checked:bg-paper motion-reduce:transition-none" />
    </Root>
  );
}
