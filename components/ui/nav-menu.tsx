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
        "grid size-8 cursor-default place-items-center border border-line-strong text-ink transition-colors hover:bg-panel",
        className,
      )}
      {...props}
    />
  );
}

export function NavMenuContent({ className, children, ...props }: ComponentProps<typeof DrawerContent>) {
  return (
    <>
      <DrawerBackdrop className="fixed inset-0 bg-paper/80" />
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
  return <DrawerTitle className={withClass("note text-ink-3", className)} {...props} />;
}

export function NavMenuClose({ className, ...props }: ComponentProps<typeof DrawerClose>) {
  return (
    <DrawerClose
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center border border-line-strong text-ink-2 hover:bg-panel hover:text-ink",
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
        "flex h-14 cursor-default items-center border-l border-transparent px-5 text-xl font-medium tracking-tight text-ink-2 no-underline transition-colors hover:bg-panel hover:text-ink aria-[current]:border-ink aria-[current]:text-ink",
        className,
      )}
      {...props}
    />
  );
}
