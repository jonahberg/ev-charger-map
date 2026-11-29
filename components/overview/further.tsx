import Link from "next/link";
import { Card, CardTitle } from "@/components/page";
import { buttonClass } from "@/components/ui/button";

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

/** The ways on from the report. */
export function Further() {
  return (
    <Card id="further" className="p-5">
      <CardTitle title="Check the counts yourself" />
      <ul className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-3">
        {WAYS.map((way) => (
          <li key={way.href} className="flex flex-col items-start gap-3">
            <Link href={way.href} className={buttonClass(way.solid ? "solid" : "outline")}>
              {way.title}
            </Link>
            <p className="max-w-[36ch] text-ink-2">{way.detail}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
