"use client";

import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { buttonClass } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { exportFileName, toCsv, toGeoJson } from "@/lib/finder/export";
import type { FinderSite } from "@/lib/finder/types";
import { plural } from "@/lib/format";

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Take the data along: the sites that pass the filters, anywhere in the
 * country, as CSV or GeoJSON built in the browser, or a link to this view.
 */
export function ExportMenu({
  count,
  date,
  prepare,
  onCopyLink,
  onDone,
  className,
}: {
  count: number;
  date: string;
  /** Resolves to the sites to write, once any names still loading have arrived. */
  prepare: () => Promise<FinderSite[]>;
  onCopyLink: () => Promise<void> | void;
  onDone: (message: string) => void;
  className?: string;
}) {
  return (
    <Menu
      onAction={async (value) => {
        if (value === "link") return onCopyLink();
        const sites = await prepare();
        if (value === "csv") download(exportFileName(date, "csv"), "text/csv;charset=utf-8", toCsv(sites));
        if (value === "geojson") {
          download(exportFileName(date, "geojson"), "application/geo+json", JSON.stringify(toGeoJson(sites)));
        }
        onDone(`Downloaded ${plural(sites.length, "site")}`);
      }}
    >
      <MenuTrigger className={cx(buttonClass("outline", "sm"), className)}>
        Export
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-3 text-ink-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuGroup>
          <MenuGroupLabel>Download {plural(count, "matching site")}</MenuGroupLabel>
          <MenuItem value="csv" disabled={!count}>
            <span>Spreadsheet</span>
            <span className="note text-ink-3">CSV</span>
          </MenuItem>
          <MenuItem value="geojson" disabled={!count}>
            <span>Map data</span>
            <span className="note text-ink-3">GeoJSON</span>
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem value="link">Copy link to this view</MenuItem>
      </MenuContent>
    </Menu>
  );
}
