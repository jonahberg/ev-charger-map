import { cx } from "@/lib/cx";
import { NO_TRAILERS_LABEL } from "@/lib/hubs/stats";

/**
 * The flag beside who can use a hub whose operator says trailers are not
 * permitted, so a loaded tractor-trailer never reads "Any truck" alone. It
 * sits on its own line under the access words, so a narrow cell never widens.
 */
export function NoTrailersFlag({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "mt-1 block w-fit border border-line-strong px-1.5 text-[0.75rem] leading-[1.4] font-normal whitespace-nowrap text-ink-2",
        className,
      )}
    >
      {NO_TRAILERS_LABEL}
    </span>
  );
}
