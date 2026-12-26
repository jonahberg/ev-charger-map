import type { BoardRow } from "./board-types";
import { CopyButton } from "@/components/ui/copy-button";
import { buttonClass } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogTitle,
  DialogContent,
  DialogBackdrop,
  DialogClose,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Explorer } from "@/lib/hubs/explorer";
import { summaryText } from "./summary-text";

/** One portable summary of the visible records. All downloads use this same filter set. */
export function Summary({
  rows,
  view,
  place,
  share,
  query,
}: {
  rows: BoardRow[];
  view: Explorer;
  place: string | null;
  share: string;
  query: string;
}) {
  if (!rows.length) return null;
  const { head, evidence, when, access, criteria, mix, capacity } = summaryText(rows, view, place);
  const words = [head, mix, evidence, capacity].filter(Boolean).join(" ");
  const text = [
    words,
    access.map((item) => item.label + ": " + item.count).join("\n"),
    criteria,
    when + " " + share,
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <Dialog>
      <DialogTrigger className={buttonClass("outline") + " max-sm:h-9 max-sm:px-2 max-sm:text-sm"}>
        <svg
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="size-4"
          aria-hidden
        >
          <path d="M2 3v12h14M5 5h9M5 8h6M5 11h3" />
        </svg>
        Summary
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="bg-panel [--dialog-width:34rem]">
        <div className="flex items-center justify-between border-b border-line-strong px-5 py-3">
          <DialogTitle>Hub summary</DialogTitle>
          <DialogClose aria-label="Close summary" className="rounded-md text-xl">
            ×
          </DialogClose>
        </div>
        <div className="overflow-y-auto p-5">
          <DialogDescription className="text-base text-ink!">{words}</DialogDescription>
          {criteria && <p className="mt-3 text-sm text-ink-2">{criteria}</p>}
          <h3 className="mt-6 mb-3 font-medium">Access</h3>
          <dl className="space-y-2.5">
            {access.map(({ label, key, count }) => (
              <div key={key} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-2 text-sm">
                <dt>{label}</dt>
                <dd className="col-span-2 flex items-center gap-2">
                  <span aria-hidden className="h-2 flex-1 rounded-sm bg-line-strong">
                    <span
                      className="block h-full rounded-sm bg-hd"
                      style={{ width: (count / rows.length) * 100 + "%" }}
                    />
                  </span>
                  <span className="num w-8 text-right font-semibold">{count}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="note mt-6">{when}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <CopyButton
              text={text}
              caption="Copy summary"
              label="Copy summary with source link"
              className="min-h-10 border-sign! bg-sign! text-on-sign! hover:bg-sign-hover! max-sm:w-full"
              manualFallback
            />
            {["csv", "json", "geojson"].map((format) => (
              <a
                key={format}
                href={"/api/v1/hubs." + format + "?" + query}
                className={buttonClass("outline", "sm") + " min-h-10 max-sm:flex-1 max-sm:px-2!"}
                download
              >
                {format === "geojson" ? "GeoJSON" : format.toUpperCase()}
              </a>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
