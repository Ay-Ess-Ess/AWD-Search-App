"use client";

import { getMessages } from "@/i18n";
import "./globals.css";

/**
 * The last safety net: shown when the root layout itself crashes. It replaces
 * the whole document, so it brings its own <html>, <body> and stylesheet.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  const t = getMessages();
  return (
    <html lang="en">
      <body className="bg-bg text-fg">
        <title>{t.common.errors.pageTitle}</title>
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
      </body>
    </html>
  );
}
