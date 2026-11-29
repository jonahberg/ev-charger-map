import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui/copy-button";

export const CODE = "font-mono text-[0.875em]";

/** One endpoint: its path, a few words on what it returns, and an example request to copy. */
export function Endpoint({
  path,
  children,
  example,
}: {
  path: string;
  children: ReactNode;
  example: string;
}) {
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-[0.9375rem] font-medium">
        <code className={CODE}>{path}</code>
      </h3>
      <p className="mt-1 text-ink-2">{children}</p>
      <div className="mt-2.5 flex items-start gap-3 border border-line-strong bg-paper py-2.5 pr-2.5 pl-3.5">
        <code className="block min-w-0 flex-1 overflow-x-auto pt-1 pb-1 font-mono text-sm whitespace-nowrap">
          {example}
        </code>
        <CopyButton text={example} label={`Copy the example request for ${path}`} />
      </div>
    </div>
  );
}
