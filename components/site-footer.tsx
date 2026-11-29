import Link from "next/link";
import { formatDate } from "@/lib/format";
import { getCheckedDate } from "@/lib/hubs/queries";
import { SITE } from "@/lib/site";

const LINK = "underline decoration-line-strong hover:text-ink hover:decoration-ink";

/**
 * Who made it, where the data comes from, and where to go next. A page shows
 * one date: the list's checked date, which the sidebar carries from `lg` up;
 * below that the sidebar is a bar without it, so the footer carries it there.
 */
export async function SiteFooter() {
  const checked = await getCheckedDate();

  return (
    <footer className="mt-16 w-full max-w-[86rem] px-5 sm:px-8 print:mt-10">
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
            Each hub comes from the public sources linked on its page, and federal station records from the{" "}
            {SITE.source.agency}&rsquo;s{" "}
            <a href={SITE.source.url} className={LINK}>
              {SITE.source.name}
            </a>
            .
          </p>
          <p className="mt-2 lg:hidden">
            Checked{" "}
            <time dateTime={checked} className="num text-ink">
              {formatDate(checked, "long")}
            </time>
          </p>
        </section>
        <nav aria-labelledby="footer-more" className="print:hidden">
          <h2 id="footer-more" className="note text-ink-3">
            More
          </h2>
          <ul className="mt-3 space-y-1.5">
            <li>
              <Link href="/method" className={LINK}>
                Method
              </Link>
            </li>
            <li>
              <Link href="/download" className={LINK}>
                Download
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
