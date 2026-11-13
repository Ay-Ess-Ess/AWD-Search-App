"use client";

import { useT } from "@/i18n";

/** The first thing a keyboard user reaches: a jump past the top bar to the page content. */
export function SkipLink() {
  const t = useT();

  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
    >
      {t.common.nav.skipToContent}
    </a>
  );
}
