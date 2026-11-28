import Link from "next/link";
import { getSummary } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:text-ink hover:decoration-current";

export async function SiteFooter() {
  const summary = await getSummary();

  return (
    <footer className="mt-24 border-t border-line print:hidden">
      <div className="mx-auto grid w-full max-w-[84rem] gap-6 px-5 py-8 text-sm text-ink-2 sm:px-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="space-y-2">
          <p>
            Built by{" "}
            <a href={SITE.author.url} className={`font-medium text-ink ${LINK}`}>
              {SITE.author.name}
            </a>
            . An independent project, not affiliated with the {SITE.source.agency}.
          </p>
          <p>
            Station records from the {SITE.source.agency}&rsquo;s{" "}
            <a href={SITE.source.url} className={LINK}>
              {SITE.source.name}
            </a>
            . Data as of <time dateTime={summary.date}>{formatDate(summary.date, "long")}</time>.
          </p>
        </div>
        <nav aria-label="About this site">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li>
              <Link href="/methodology" className={LINK}>
                Methodology
              </Link>
            </li>
            <li>
              <Link href="/data" className={LINK}>
                Data
              </Link>
            </li>
            <li>
              <a href={SITE.repo} className={LINK}>
                GitHub
              </a>
            </li>
            <li>
              <a href={SITE.issues} className={LINK}>
                Report a problem
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
