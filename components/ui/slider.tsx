import {
  Slider as Root,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue as Value,
} from "@ui-sdk/react/slider";
import type { ComponentProps, ReactNode } from "react";
import { withClass } from "@/lib/cx";

type RootProps = Omit<ComponentProps<typeof Root>, "children"> & {
  /** Names the thumb when no FieldLabel does. */
  thumbLabel?: string;
  /** Shown above the rail, like a SliderValue. */
  children?: ReactNode;
  /** Shown under the rail, like tick labels. */
  footer?: ReactNode;
};

/**
 * A single-thumb slider on a hairline rail, with a square thumb.
 * Name it with a FieldLabel in a Field, or with `thumbLabel`.
 */
export function Slider({ className, thumbLabel, children, footer, ...props }: RootProps) {
  return (
    <Root className={withClass("w-full data-disabled:opacity-50", className)} {...props}>
      {children}
      <SliderControl className="relative flex h-7 cursor-default touch-none items-center">
        <SliderTrack className="relative h-px w-full bg-line-strong">
          <SliderIndicator className="h-px bg-ink" />
          <SliderThumb
            aria-label={thumbLabel}
            className="top-1/2 size-3.5 -translate-y-1/2 border border-paper bg-ink transition-[scale] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-md data-dragging:scale-125 motion-reduce:transition-none"
          />
        </SliderTrack>
      </SliderControl>
      {footer}
    </Root>
  );
}

export function SliderValue({ className, ...props }: ComponentProps<typeof Value>) {
  return <Value className={withClass("num text-sm text-ink", className)} {...props} />;
}
