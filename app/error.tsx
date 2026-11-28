"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Page, PageHeader } from "@/components/page";
import { Button, buttonClass } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Page>
      <PageHeader
        title="This page could not load"
        lede="Something went wrong while building it. Trying again usually works; if it keeps happening, please report it."
      >
        {digest ? (
          <p className="num mt-4 text-sm text-ink-3">
            Reference <code>{digest}</code>
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="solid" onClick={() => retry()}>
            Try again
          </Button>
          <Link href="/" className={buttonClass("outline")}>
            Go to the overview
          </Link>
          <a href={SITE.issues} className={buttonClass("quiet")}>
            Report a problem
          </a>
        </div>
      </PageHeader>
    </Page>
  );
}
