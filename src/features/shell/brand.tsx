"use client";

import Link from "next/link";
import type { Route } from "next";
import { useT } from "@/i18n";

/** The product mark and name at the left of a top bar. */
export function Brand({ href, suffix }: { href: Route; suffix?: string }) {
  const t = useT();

  return (
    <Link href={href} className="flex h-12 shrink-0 items-center gap-2 font-semibold">
      <span
        aria-hidden="true"
        className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-on-accent"
      >
        {t.common.appName.charAt(0)}
      </span>
      <span>{t.common.appName}</span>
      {suffix !== undefined ? <span className="font-normal text-fg-muted">{suffix}</span> : null}
    </Link>
  );
}
