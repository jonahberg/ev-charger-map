import {
  createTooltipController,
  Tooltip as Root,
  TooltipContent as Content,
  TooltipTrigger as Trigger,
} from "@ui-sdk/react/tooltip";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/**
 * A short hint on hover and keyboard focus. For charts, share one tooltip
 * between many marks with `createTooltipController()` and a payload.
 * Tooltips never open on touch, so nothing may live only in one.
 */
export const Tooltip = Root;
export const TooltipTrigger = Trigger;
export { createTooltipController };

export function TooltipContent<Payload = unknown>({
  className,
  ...props
}: ComponentProps<typeof Content<Payload>>) {
  return (
    <Content<Payload>
      className={withClass(
        "z-50 max-w-[19rem] border border-line-strong bg-paper px-3 py-2.5 text-sm text-ink transition-opacity duration-100 data-ending-style:opacity-0 data-starting-style:opacity-0 data-instant:transition-none motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}
