import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui/copy-button";

export const CODE = "font-mono text-[0.875em]";

/**
 * One endpoint: its path, a few words on what it returns, and an example
 * request to copy. The example wraps, breaking a long address anywhere, so it
 * is readable whole at any width.
 */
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
      <h3 className="text-[0.9375rem] font-medium wrap-anywhere">
        <code className={CODE}>{path}</code>
      </h3>
      <p className="mt-1 text-ink-2">{children}</p>
      <div className="mt-2.5 flex flex-col items-start gap-2 border border-line-strong bg-paper p-3 sm:flex-row sm:gap-3">
        <code className="block min-w-0 max-w-full sm:flex-1 py-1 font-mono text-sm [overflow-wrap:anywhere]">
          {example}
        </code>
        <CopyButton
          text={example}
          label={`Copy the example request for ${path}`}
          className="max-sm:min-h-10"
        />
      </div>
    </div>
  );
}
