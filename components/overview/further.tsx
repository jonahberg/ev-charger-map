import Link from "next/link";
import { cx } from "@/lib/cx";
import { Block, Heading } from "./layout";

const WAYS = [
  {
    href: "/map",
    title: "Open the map",
    detail: "Every site marked for trucks, with its power, ports and record.",
    solid: true,
  },
  {
    href: "/methodology",
    title: "How this is counted",
    detail: "What the federal fields mean, what they leave out and how this site reads them.",
    solid: false,
  },
  {
    href: "/data",
    title: "Get the data",
    detail: "The counts and the site list behind every figure, to check or reuse.",
    solid: false,
  },
];

/** Section 8: the ways on from the front page. */
export function Further() {
  return (
    <Block id="further">
      <Heading>Check the counts yourself</Heading>
      <ul className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-3">
        {WAYS.map((way) => (
          <li key={way.href} className="flex flex-col border border-line-strong">
            <Link
              href={way.href}
              className={cx(
                "flex h-20 items-center px-6 text-2xl font-medium tracking-tight transition-colors sm:px-8",
                way.solid ? "bg-sign text-on-sign hover:bg-sign-hover" : "hover:bg-panel",
              )}
            >
              {way.title}
            </Link>
            <p className="border-t border-line-strong px-6 py-5 text-ink-2 sm:px-8">{way.detail}</p>
          </li>
        ))}
      </ul>
    </Block>
  );
}
