import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-24 w-full max-w-[90rem] px-5 sm:px-10">
      <div className="flex flex-col gap-2 border-t border-line-strong py-8 text-sm text-ink-2 md:flex-row md:items-baseline md:justify-between">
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
