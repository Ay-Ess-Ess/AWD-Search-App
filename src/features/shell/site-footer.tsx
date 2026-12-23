"use client";

import { useSettings } from "@/data/hooks";
import { useT } from "@/i18n";

/** The small print at the bottom of the search page: the disclaimer and a privacy reminder. */
export function SiteFooter() {
  const t = useT();
  const settings = useSettings();
  const disclaimer = settings.data?.disclaimerText?.trim() ?? "";

  return (
    <footer className="mx-auto w-full max-w-[1120px] px-[clamp(14px,3vw,28px)] pb-10 text-xs text-fg-muted">
      {/* The disclaimer an admin set; the privacy reminder stands in while there is none. */}
      <p>{disclaimer === "" ? t.common.footer.private : disclaimer}</p>
    </footer>
  );
}
