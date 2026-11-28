import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@ui-sdk/react/drawer";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * The site's navigation on narrow screens: a modal sheet from the right,
 * built on Drawer. NavMenuLink is a Drawer Close part rendered as the link
 * you pass, so choosing a page closes the sheet and returns focus.
 */
export function NavMenu(props: ComponentProps<typeof Drawer>) {
  return <Drawer side="right" themeColor {...props} />;
}

export function NavMenuTrigger({ className, ...props }: ComponentProps<typeof DrawerTrigger>) {
  return (
    <DrawerTrigger
      className={withClass(
        "inline-flex h-9 cursor-default items-center gap-2 border border-line px-2.5 text-sm font-medium text-ink-2 hover:border-line-strong hover:text-ink data-open:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function NavMenuContent({ className, children, ...props }: ComponentProps<typeof DrawerContent>) {
  return (
    <>
      <DrawerBackdrop className="fixed inset-0 bg-[rgb(0_0_0/0.55)]" />
      <DrawerContent
        className={withClass(
          "flex h-full w-[min(22rem,88vw)] flex-col border-l border-line-strong bg-paper text-ink outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </DrawerContent>
    </>
  );
}

export function NavMenuTitle({ className, ...props }: ComponentProps<typeof DrawerTitle>) {
  return <DrawerTitle className={withClass("text-sm font-semibold text-ink-3", className)} {...props} />;
}

export function NavMenuClose({ className, ...props }: ComponentProps<typeof DrawerClose>) {
  return (
    <DrawerClose
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center text-ink-2 hover:bg-panel hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** A page link inside the menu. Pass the link element as `render`, and aria-current on the current page. */
export function NavMenuLink({ className, ...props }: ComponentProps<typeof DrawerClose>) {
  return (
    <DrawerClose
      className={withClass(
        "flex h-12 cursor-default items-center border-l-2 border-transparent px-4 text-[1.0625rem] font-medium text-ink-2 no-underline hover:bg-panel hover:text-ink aria-[current]:border-sign aria-[current]:text-ink",
        className,
      )}
      {...props}
    />
  );
}
