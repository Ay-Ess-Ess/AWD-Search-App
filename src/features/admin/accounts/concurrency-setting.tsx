"use client";

/**
 * The second worker-wide setting on the Accounts page: how many account windows
 * may run a search at the same time, across all airlines. A compact inline
 * control — "Search up to [10] windows at once" — where Save appears only once
 * the number changes. Each window still runs one search at a time, so the real
 * limit is this or the number of signed-in accounts, whichever is smaller; the
 * worker remembers it across restarts.
 */
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { MAX_CONCURRENT_SEARCHES, MIN_CONCURRENT_SEARCHES } from "@/core/award-search";
import { useSetMaxConcurrentSearches } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

export function ConcurrencySetting({ maxConcurrentSearches }: { maxConcurrentSearches: number }) {
  const t = useT();
  const texts = t.adminAccounts.concurrency;
  const toast = useToast();
  const reportError = useReportError();
  const setMax = useSetMaxConcurrentSearches();
  const fieldId = useId();

  const [value, setValue] = useState(String(maxConcurrentSearches));
  const [error, setError] = useState<string | undefined>(undefined);

  // Follow the saved value when it changes elsewhere and we are not mid-save.
  const [synced, setSynced] = useState(maxConcurrentSearches);
  if (maxConcurrentSearches !== synced && !setMax.isPending) {
    setSynced(maxConcurrentSearches);
    setValue(String(maxConcurrentSearches));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (setMax.isPending) return;
    const max = Number(value);
    if (
      !Number.isInteger(max) ||
      max < MIN_CONCURRENT_SEARCHES ||
      max > MAX_CONCURRENT_SEARCHES
    ) {
      setError(fill(texts.invalid, { min: MIN_CONCURRENT_SEARCHES, max: MAX_CONCURRENT_SEARCHES }));
      return;
    }
    setError(undefined);
    setMax.mutate(max, {
      onSuccess: () => toast.show({ title: fill(texts.saved, { max }), tone: "success" }),
      onError: reportError,
    });
  }

  const changed = value.trim() !== String(maxConcurrentSearches);

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={texts.label}
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm"
    >
      <label htmlFor={fieldId} className="font-medium text-fg-muted" title={texts.hint}>
        {texts.label}
      </label>
      <div className="w-16 shrink-0">
        <Input
          id={fieldId}
          type="number"
          inputMode="numeric"
          min={MIN_CONCURRENT_SEARCHES}
          max={MAX_CONCURRENT_SEARCHES}
          className="text-center"
          invalid={error !== undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
        />
      </div>
      <span className="text-fg-muted">{texts.unit}</span>
      {changed ? (
        <Button type="submit" size="sm" variant="secondary" loading={setMax.isPending}>
          {texts.save}
        </Button>
      ) : null}
      {error ? <span className="basis-full text-warning">{error}</span> : null}
    </form>
  );
}
