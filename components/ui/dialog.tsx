import {
  createDialogController,
  Dialog as Root,
  DialogBackdrop as Backdrop,
  DialogClose as Close,
  DialogContent as Content,
  DialogDescription as Description,
  DialogShortcut as Shortcut,
  DialogTitle as Title,
  DialogTrigger as Trigger,
} from "@ui-sdk/react/dialog";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A focused task over the page. Compose Dialog, DialogTrigger, DialogBackdrop
 * and DialogContent; give the content a DialogTitle. Escape, an outside press
 * and the Close part close it, and focus returns to the trigger.
 */
export const Dialog = Root;
export const DialogTrigger = Trigger;
export { createDialogController };

export function DialogBackdrop({ className, ...props }: ComponentProps<typeof Backdrop>) {
  return (
    <Backdrop
      className={withClass(
        "fixed inset-0 bg-[rgb(0_0_0/0.55)] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function DialogContent({ className, ...props }: ComponentProps<typeof Content>) {
  return (
    <Content
      className={withClass(
        "fixed inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] flex-col overflow-hidden border border-line-strong bg-paper text-ink shadow-[0_24px_64px_rgb(0_0_0/0.35)] outline-none transition-[opacity,translate] duration-150 data-ending-style:translate-y-1 data-ending-style:opacity-0 data-starting-style:translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof Title>) {
  return <Title className={withClass("text-lg leading-tight font-bold tracking-tight", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof Description>) {
  return <Description className={withClass("text-[0.9375rem] text-ink-2", className)} {...props} />;
}

export function DialogClose({ className, ...props }: ComponentProps<typeof Close>) {
  return (
    <Close
      className={withClass(
        "grid size-9 shrink-0 cursor-default place-items-center text-ink-2 hover:bg-panel hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** The trigger's keyboard shortcut, formatted for the platform (⌘K or Ctrl+K). Decorative: the trigger carries aria-keyshortcuts. */
export function DialogShortcut({ className, ...props }: ComponentProps<typeof Shortcut>) {
  return (
    <Shortcut
      aria-hidden
      className={withClass(
        "num inline-flex h-5 items-center border border-line px-1.5 text-xs font-medium text-ink-3",
        className,
      )}
      {...props}
    />
  );
}
