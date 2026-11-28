type ClassValue = string | false | null | undefined;

/** Joins class names, skipping empty values. */
export function cx(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}

/**
 * Puts a wrapper's own classes in front of the caller's. UI SDK parts accept
 * className as a string or as a function of the part's state; this keeps both.
 */
export function withClass<State>(
  base: string,
  className: string | ((state: State) => string | undefined) | undefined,
): string | ((state: State) => string) {
  if (typeof className === "function") return (state: State) => cx(base, className(state));
  return cx(base, className);
}
