import Link from "next/link";
import { getSummary } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";

const LINK = "underline decoration-line-strong hover:text-ink hover:decoration-ink";

/** Who made it, where the numbers come from and how fresh they are, and where to go next. */
export async function SiteFooter() {
  const summary = await getSummary();

  return (
    <footer className="mx-auto mt-24 w-full max-w-[90rem] px-5 sm:px-10 print:mt-10">
      <div className="grid gap-8 border-t border-line-strong py-10 text-sm text-ink-2 md:grid-cols-[minmax(0,5fr)_minmax(0,5fr)_minmax(0,2fr)] md:gap-10">
        <section aria-labelledby="footer-about">
          <h2 id="footer-about" className="note text-ink-3">
            {SITE.name}
          </h2>
          <p className="mt-3 max-w-[44ch]">
            Built by{" "}
            <a href={SITE.author.url} className={`font-medium text-ink ${LINK}`}>
              {SITE.author.name}
            </a>
            . An independent project, not affiliated with the {SITE.source.agency}.
          </p>
        </section>
        <section aria-labelledby="footer-source">
          <h2 id="footer-source" className="note text-ink-3">
            Source
          </h2>
          <p className="mt-3 max-w-[44ch]">
            Station records from the {SITE.source.agency}&rsquo;s{" "}
            <a href={SITE.source.url} className={LINK}>
              {SITE.source.name}
            </a>
            . Data as of{" "}
            <time dateTime={summary.date} className="num text-ink">
              {formatDate(summary.date, "long")}
            </time>
            .
          </p>
        </section>
        <nav aria-labelledby="footer-more" className="print:hidden">
          <h2 id="footer-more" className="note text-ink-3">
            More
          </h2>
          <ul className="mt-3 space-y-1.5">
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
                GitHub repository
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
