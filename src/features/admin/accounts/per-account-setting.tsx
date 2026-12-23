"use client";

/**
 * The third worker-wide setting on the Accounts page: how many searches ONE
 * account may run at the same time, each in its own tab of that account's window
 * (they share the one sign-in). A compact inline control — "Each account runs up
 * to [2] searches at once" — where Save appears only once the number changes.
 * Above 1 lets a round trip search both legs together on a single account; the
 * scheduler still spreads searches across different accounts first and only opens
 * an extra tab when none is free. The worker remembers it across restarts.
 */
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { MAX_SEARCHES_PER_ACCOUNT, MIN_SEARCHES_PER_ACCOUNT } from "@/core/award-search";
import { useSetMaxSearchesPerAccount } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

export function PerAccountSetting({ maxSearchesPerAccount }: { maxSearchesPerAccount: number }) {
  const t = useT();
  const texts = t.adminAccounts.perAccount;
  const toast = useToast();
  const reportError = useReportError();
  const setMax = useSetMaxSearchesPerAccount();
  const fieldId = useId();

  const [value, setValue] = useState(String(maxSearchesPerAccount));
  const [error, setError] = useState<string | undefined>(undefined);

  // Follow the saved value when it changes elsewhere and we are not mid-save.
  const [synced, setSynced] = useState(maxSearchesPerAccount);
  if (maxSearchesPerAccount !== synced && !setMax.isPending) {
    setSynced(maxSearchesPerAccount);
    setValue(String(maxSearchesPerAccount));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (setMax.isPending) return;
    const max = Number(value);
    if (
      !Number.isInteger(max) ||
      max < MIN_SEARCHES_PER_ACCOUNT ||
      max > MAX_SEARCHES_PER_ACCOUNT
    ) {
      setError(
        fill(texts.invalid, { min: MIN_SEARCHES_PER_ACCOUNT, max: MAX_SEARCHES_PER_ACCOUNT }),
      );
      return;
    }
    setError(undefined);
    setMax.mutate(max, {
      onSuccess: () => toast.show({ title: fill(texts.saved, { max }), tone: "success" }),
      onError: reportError,
    });
  }

  const changed = value.trim() !== String(maxSearchesPerAccount);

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
          min={MIN_SEARCHES_PER_ACCOUNT}
          max={MAX_SEARCHES_PER_ACCOUNT}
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
