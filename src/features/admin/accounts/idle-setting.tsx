"use client";

/**
 * The one worker-wide setting on the Accounts page: how long an account's
 * browser window stays open on the search computer, with no search, before the
 * worker closes it. A compact inline control — "Close idle windows after [60]
 * min" — where Save appears only once the number changes. It takes effect on
 * the next window that opens, and the worker remembers it across restarts.
 */
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useSetIdleMinutes } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

const MIN_MINUTES = 1;
const MAX_MINUTES = 1440;

export function IdleSetting({ idleMinutes }: { idleMinutes: number }) {
  const t = useT();
  const texts = t.adminAccounts.idle;
  const toast = useToast();
  const reportError = useReportError();
  const setIdle = useSetIdleMinutes();
  const fieldId = useId();

  const [value, setValue] = useState(String(idleMinutes));
  const [error, setError] = useState<string | undefined>(undefined);

  // Follow the saved value when it changes elsewhere and we are not mid-save.
  const [synced, setSynced] = useState(idleMinutes);
  if (idleMinutes !== synced && !setIdle.isPending) {
    setSynced(idleMinutes);
    setValue(String(idleMinutes));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (setIdle.isPending) return;
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < MIN_MINUTES || minutes > MAX_MINUTES) {
      setError(texts.invalid);
      return;
    }
    setError(undefined);
    setIdle.mutate(minutes, {
      onSuccess: () => toast.show({ title: fill(texts.saved, { minutes }), tone: "success" }),
      onError: reportError,
    });
  }

  const changed = value.trim() !== String(idleMinutes);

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
          min={MIN_MINUTES}
          max={MAX_MINUTES}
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
        <Button type="submit" size="sm" variant="secondary" loading={setIdle.isPending}>
          {texts.save}
        </Button>
      ) : null}
      {error ? <span className="basis-full text-warning">{error}</span> : null}
    </form>
  );
}
