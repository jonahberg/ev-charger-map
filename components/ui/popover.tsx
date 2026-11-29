import {
  createPopoverController,
  Popover as Root,
  PopoverContent as Content,
  PopoverTitle as Title,
  PopoverTrigger as Trigger,
} from "@ui-sdk/react/popover";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A small panel opened from a button, which may hold links. With
 * `openOnHover` it also opens when the pointer rests on its trigger; a press,
 * a tap or Enter always opens it. One popover can serve many triggers through
 * `createPopoverController()` and a payload.
 */
export const Popover = Root;
export { createPopoverController };

export function PopoverTrigger({ className, ...props }: ComponentProps<typeof Trigger>) {
  return <Trigger className={withClass("cursor-default", className)} {...props} />;
}

export function PopoverContent<Payload = unknown>({
  className,
  ...props
}: ComponentProps<typeof Content<Payload>>) {
  return (
    <Content<Payload>
      className={withClass(
        "z-50 max-h-(--available-height) w-max max-w-[min(20rem,calc(100vw-2rem))] overflow-y-auto border border-line-strong bg-paper p-3 text-sm text-ink transition-opacity duration-100 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function PopoverTitle({ className, ...props }: ComponentProps<typeof Title>) {
  return <Title className={withClass("text-sm font-semibold", className)} {...props} />;
}
