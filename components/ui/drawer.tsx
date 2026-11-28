import {
  Drawer as Root,
  DrawerClose as Close,
  DrawerContent as Content,
  DrawerDescription as Description,
  DrawerTitle as Title,
} from "@ui-sdk/react/drawer";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A sheet that slides in from an edge. `side="right"` gives a full-height
 * panel; `side="bottom"` gives a mobile sheet. Pass `modal={false}` to keep
 * the page usable beside it.
 */
export const Drawer = Root;

export function DrawerContent({ className, ...props }: ComponentProps<typeof Content>) {
  return (
    <Content
      className={withClass(
        "flex flex-col bg-paper text-ink shadow-[0_0_0_1px_var(--line),0_12px_40px_rgb(20_33_27/0.16)] outline-none data-[side=bottom]:max-h-[82dvh] data-[side=bottom]:w-full data-[side=bottom]:rounded-t-2xl data-[side=right]:h-full data-[side=right]:w-[26rem] data-[side=right]:max-w-[92vw]",
        className,
      )}
      {...props}
    />
  );
}

export function DrawerTitle({ className, ...props }: ComponentProps<typeof Title>) {
  return (
    <Title className={withClass("text-xl leading-tight font-bold tracking-tight", className)} {...props} />
  );
}

export function DrawerDescription({ className, ...props }: ComponentProps<typeof Description>) {
  return <Description className={withClass("text-[0.9375rem] text-ink-2", className)} {...props} />;
}

export function DrawerClose({ className, ...props }: ComponentProps<typeof Close>) {
  return (
    <Close
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center rounded-md text-ink-2 hover:bg-panel hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}
