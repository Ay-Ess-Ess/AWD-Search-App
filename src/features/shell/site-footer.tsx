"use client";

import { useSettings } from "@/data/hooks";
import { useT } from "@/i18n";

/** The line at the bottom of every page: the disclaimer set by an admin, and a privacy reminder. */
export function SiteFooter() {
  const t = useT();
  const settings = useSettings();
  const disclaimer = settings.data?.disclaimerText.trim() ?? "";

  return (
    <footer className="border-t border-border px-4 py-3 text-xs text-fg-subtle">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap justify-between gap-x-6 gap-y-1">
        <p>{disclaimer}</p>
        <p>{t.common.footer.private}</p>
      </div>
    </footer>
  );
}
