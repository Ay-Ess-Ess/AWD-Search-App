"use client";

import Link from "next/link";
import type { Route } from "next";
import { useT } from "@/i18n";

/** The product mark and name at the left of a top bar: the lime "M" tile and "Milepost". */
export function Brand({ href, tag }: { href: Route; tag?: string }) {
  const t = useT();

  return (
    <Link
      href={href}
      className="mr-auto flex shrink-0 items-center gap-[9px] text-lg font-extrabold tracking-[-0.02em] text-fg hover:text-fg"
    >
      <span
        aria-hidden="true"
        className="grid size-6 place-items-center rounded-[7px] bg-accent font-mono text-[13px] font-bold text-on-accent"
      >
        {t.common.appName.charAt(0)}
      </span>
      <span>{t.common.appName}</span>
      {tag !== undefined ? (
        <span className="rounded-sm border border-border px-[7px] py-px text-[11px] font-bold tracking-[0.08em] text-fg-muted uppercase">
          {tag}
        </span>
      ) : null}
    </Link>
  );
}
