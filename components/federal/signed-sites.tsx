"use client";

import { buttonClass } from "@/components/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cx } from "@/lib/cx";
import type { SignedSite } from "@/lib/hubs/federal-summary";

const LINK = "underline decoration-line-strong underline-offset-2 hover:decoration-ink";

/**
 * Opens the list of sites federal records list for trucks that show a sign of
 * serving them: each site, the signs it shows, and its federal record.
 */
export function SignedSites({ sites }: { sites: (SignedSite & { url: string })[] }) {
  return (
    <Dialog>
      <DialogTrigger className={cx(buttonClass("outline", "sm"), "self-start")}>
        Show these sites
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="[--dialog-height:40rem] [--dialog-width:44rem]">
        <div className="flex items-start justify-between gap-4 border-b border-line-strong p-5">
          <div className="min-w-0">
            <DialogTitle>Sites listed for trucks that show a sign</DialogTitle>
            <DialogDescription className="mt-1">Each links to its federal record.</DialogDescription>
          </div>
          <DialogClose aria-label="Close">
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </DialogClose>
        </div>
        <div className="min-h-0 overflow-y-auto">
          <table className="w-full border-collapse text-left text-[0.9375rem]">
            <thead>
              <tr className="note border-b border-line-strong">
                <th scope="col" className="py-2.5 pr-4 pl-5 font-normal">
                  Site
                </th>
                <th scope="col" className="py-2.5 pr-5 font-normal">
                  Sign
                </th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => (
                <tr key={site.id} className="border-b border-line align-top last:border-b-0">
                  <th scope="row" className="py-2.5 pr-4 pl-5 font-normal">
                    <a href={site.url} className={cx("font-medium", LINK)}>
                      {site.name}
                    </a>
                    <span className="note mt-0.5 block">
                      {site.city}, {site.state}
                    </span>
                  </th>
                  <td className="py-2.5 pr-5 text-ink-2">
                    {site.signs.map((sign) => sign.charAt(0).toUpperCase() + sign.slice(1)).join(". ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
