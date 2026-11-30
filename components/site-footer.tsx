import Link from "next/link";
import { formatDate } from "@/lib/format";
import { getCheckedDate } from "@/lib/hubs/queries";
import { SITE } from "@/lib/site";

const LINK = "underline decoration-line-strong hover:text-ink hover:decoration-ink";

/**
 * One line: who made it, then the method, where to report a wrong hub, and the code.
 * Below the wide layout there is no sidebar card, so the checked date leads the line there.
 */
export async function SiteFooter() {
  const checked = await getCheckedDate();
  return (
    <footer className="mt-16 w-full max-w-[86rem] px-5 sm:px-8 print:mt-10">
      <p className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line-strong py-8 text-sm text-ink-2">
        <span className="w-full lg:hidden print:hidden">Checked {formatDate(checked, "long")}</span>
        <span>
          Built by{" "}
          <a href={SITE.author.url} className={`font-medium text-ink ${LINK}`}>
            {SITE.author.name}
          </a>
        </span>
        <Link href="/method" className={`${LINK} print:hidden`}>
          Method
        </Link>
        <a href={SITE.issues} className={`${LINK} print:hidden`}>
          Report a problem
        </a>
        <a href={SITE.repo} className={`${LINK} print:hidden`}>
          GitHub
        </a>
      </p>
    </footer>
  );
}
