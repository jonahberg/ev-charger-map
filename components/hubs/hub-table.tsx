/** A column head. */
export const HEAD = "border-b border-line-strong px-3 py-3 font-normal";
/* For the hub page's tables. On a phone each row stacks: the first cell across the top, then each cell under its own `data-label`. */
export const CELL =
  "px-3 py-3 align-top max-md:p-0 max-md:before:block max-md:before:text-[0.8125rem] max-md:before:leading-[1.35] max-md:before:text-ink-2 max-md:before:content-[attr(data-label)]";
export const STACK_TABLE = "w-full border-collapse text-[0.9375rem] max-md:block";
export const STACK_ROW =
  "border-b border-line last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2.5 max-md:px-5 max-md:py-4";
