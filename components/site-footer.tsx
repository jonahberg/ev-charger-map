import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-2 px-5 py-8 text-sm text-ink-2 sm:px-8 md:flex-row md:items-baseline md:justify-between">
        <p>
          Built by{" "}
          <a
            href={SITE.author.url}
            className="font-medium text-ink underline decoration-line-strong hover:decoration-ink"
          >
            {SITE.author.name}
          </a>
          . An independent project, not affiliated with the Department of Energy.
        </p>
        <p>
          Station records from the {SITE.source.agency}&rsquo;s{" "}
          <a href={SITE.source.url} className="underline decoration-line-strong hover:decoration-ink">
            {SITE.source.name}
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
