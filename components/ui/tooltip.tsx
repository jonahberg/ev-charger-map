import {
  createTooltipController,
  Tooltip as Root,
  TooltipContent as Content,
  TooltipTrigger as Trigger,
} from "@ui-sdk/react/tooltip";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** A short hint on hover and keyboard focus. Plain text only; nothing inside can be pressed. */
export const Tooltip = Root;
export const TooltipTrigger = Trigger;
export { createTooltipController };

export function TooltipContent<Payload = unknown>({
  className,
  ...props
}: ComponentProps<typeof Content<Payload>>) {
  return (
    <Content<Payload>
      sideOffset={8}
      className={withClass(
        "pointer-events-none max-w-72 border border-line-strong bg-panel px-2.5 py-1.5 text-[0.8125rem] leading-snug text-ink transition-opacity duration-100 data-ending-style:opacity-0 data-instant:transition-none data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}
