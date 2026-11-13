"use client";

import { getMessages } from "@/i18n";

/**
 * Shown when a page crashes while rendering. Failed data requests do not end
 * up here: each screen shows those next to the list or form they belong to.
 */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const t = getMessages();
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm space-y-3 text-center" role="alert">
        <h1 className="text-xl font-semibold">{t.common.errors.pageTitle}</h1>
        <p className="text-fg-muted">{t.common.errors.pageBody}</p>
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-8 items-center rounded-md bg-accent px-3 font-medium text-on-accent hover:bg-accent-hover"
        >
          {t.common.actions.retry}
        </button>
      </div>
    </main>
  );
}
