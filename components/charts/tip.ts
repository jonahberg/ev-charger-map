import type { MarkKind } from "./figure";

/** What a chart's hover tooltip shows: a title, then values with their names. */
export interface Tip {
  title: string;
  lines?: { value: string; label: string; kind?: MarkKind }[];
  note?: string;
}

/**
 * Serializes a tooltip for a mark's `data-tip` attribute. Marks stay
 * server-rendered; one `TooltipLayer` around the figure reads the attribute.
 */
export function tip(value: Tip): string {
  return JSON.stringify(value);
}
