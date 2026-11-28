import {
  Drawer as Root,
  DrawerClose as Close,
  DrawerContent as Content,
  DrawerDescription as Description,
  DrawerHandle as Handle,
  DrawerTitle as Title,
} from "@ui-sdk/react/drawer";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

export type { SnapPoint } from "@ui-sdk/react/drawer";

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
        "flex flex-col bg-paper text-ink shadow-[0_0_0_1px_var(--line-strong),0_24px_60px_rgb(0_0_0/0.45)] outline-none data-[side=bottom]:max-h-[82dvh] data-[side=bottom]:w-full data-[side=right]:h-full data-[side=right]:w-[26rem] data-[side=right]:max-w-[92vw]",
        className,
      )}
      {...props}
    />
  );
}

export function DrawerTitle({ className, ...props }: ComponentProps<typeof Title>) {
  return (
    <Title className={withClass("text-xl leading-tight font-medium tracking-tight", className)} {...props} />
  );
}

export function DrawerDescription({ className, ...props }: ComponentProps<typeof Description>) {
  return <Description className={withClass("text-[0.9375rem] text-ink-2", className)} {...props} />;
}

/** A grip at the top of a sheet with snap points: press it, or use the arrow keys, to resize. */
export function DrawerHandle({ className, ...props }: ComponentProps<typeof Handle>) {
  return (
    <Handle
      className={withClass(
        "group grid h-6 w-full shrink-0 cursor-default place-items-center focus-visible:-outline-offset-2",
        className,
      )}
      {...props}
    >
      <span aria-hidden className="h-1 w-9 bg-line-strong transition-colors group-hover:bg-ink-3" />
    </Handle>
  );
}

export function DrawerClose({ className, ...props }: ComponentProps<typeof Close>) {
  return (
    <Close
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center border border-line-strong text-ink-2 hover:bg-panel hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}
