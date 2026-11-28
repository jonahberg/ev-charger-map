import { Field as Root, FieldDescription as Description, FieldLabel as Label } from "@ui-sdk/react/field";
import type { ComponentProps } from "react";
import { withClass } from "@/lib/cx";

/** Connects a control to its label and description. */
export const Field = Root;

/** A field's name, lettered like an annotation on a drawing. */
export function FieldLabel({ className, ...props }: ComponentProps<typeof Label>) {
  return <Label className={withClass("note text-ink-3", className)} {...props} />;
}

export function FieldDescription({ className, ...props }: ComponentProps<typeof Description>) {
  return <Description className={withClass("text-sm text-ink-2", className)} {...props} />;
}
