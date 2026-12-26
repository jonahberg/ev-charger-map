import { Button as Base } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";
import { cx, withClass } from "@/lib/cx";

type Variant = "solid" | "outline" | "quiet";
type Size = "md" | "sm";

const BASE =
  "inline-flex rounded-md cursor-pointer items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors data-disabled:opacity-50";
const VARIANTS: Record<Variant, string> = {
  solid: "bg-sign text-on-sign hover:bg-sign-hover",
  outline: "border border-line-strong text-ink hover:border-ink-3 hover:bg-panel",
  quiet: "text-ink-2 hover:bg-panel hover:text-ink",
};
const SIZES: Record<Size, string> = { md: "h-10 px-4 text-[0.9375rem]", sm: "h-8 px-3 text-sm" };

/** The classes of a button, for links that should look like one. */
export function buttonClass(variant: Variant = "outline", size: Size = "md"): string {
  return cx(BASE, VARIANTS[variant], SIZES[size]);
}

/** A button. `solid` is the one main action on a screen; everything else is `outline` or `quiet`. */
export function Button({
  variant = "outline",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Base> & { variant?: Variant; size?: Size }) {
  return <Base className={withClass(buttonClass(variant, size), className)} {...props} />;
}
