"use client";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { errorMessage } from "@/lib/error-message";

/** Shown in place of a list or form when its data could not be loaded. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useT();
  return (
    <Banner
      tone="danger"
      title={t.common.errors.loadFailed}
      actions={
        onRetry ? (
          <Button size="sm" onClick={onRetry}>
            {t.common.actions.retry}
          </Button>
        ) : undefined
      }
    >
      {errorMessage(t, error)}
    </Banner>
  );
}
