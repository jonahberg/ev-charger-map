import { Switch as Root, SwitchThumb } from "@ui-sdk/react/switch";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * An on/off setting that takes effect as soon as it changes: a track
 * whose thumb slides across. Put it in a label with its text, and keep that
 * text the same in both states.
 */
export function Switch({ className, ...props }: Omit<ComponentProps<typeof Root>, "children">) {
  return (
    <Root
      className={withClass(
        "group relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full items-center border border-line-strong bg-paper transition-colors data-checked:border-md data-checked:bg-md data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchThumb className="ml-[3px] size-3 rounded-full bg-ink-3 transition-[translate,background-color] duration-150 data-checked:translate-x-4 data-checked:bg-paper motion-reduce:transition-none" />
    </Root>
  );
}
