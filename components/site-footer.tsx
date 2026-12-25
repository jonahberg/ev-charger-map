import Link from "next/link";
import { SITE } from "@/lib/site";

const LINK = "hover:text-ink hover:underline";
export function SiteFooter() {
  return (
    <footer className="mx-auto mt-6 w-full max-w-[98rem] px-4 sm:px-8 print:mt-4">
      <p className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line-strong py-5 text-sm text-ink-2">
        <span className="mr-auto max-sm:w-full">
          An independent project by{" "}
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
