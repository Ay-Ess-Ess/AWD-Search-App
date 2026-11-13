"use client";

/**
 * The box at the top of Admin → United accounts: a name for the account and
 * "Add account". No password is asked for: a person signs in to the account
 * by hand in its Chrome window on the search computer afterwards.
 */
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { MAX_ACCOUNT_LABEL_LENGTH } from "@/core/award-search";
import { useAddAwardAccount } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

export function AddAccountForm() {
  const t = useT();
  const texts = t.adminAccounts.form;
  const toast = useToast();
  const reportError = useReportError();
  const addAccount = useAddAwardAccount();
  const [label, setLabel] = useState("");
  const [missing, setMissing] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addAccount.isPending) return;
    const trimmed = label.trim();
    setMissing(trimmed === "");
    if (trimmed === "") return;
    addAccount.mutate(trimmed, {
      onSuccess: () => {
        toast.show({ title: fill(texts.added, { label: trimmed }), tone: "success" });
        setLabel("");
      },
      onError: reportError,
    });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label={texts.title}
      className="flex flex-wrap items-end gap-x-3.5 gap-y-2.5 rounded-lg border border-border bg-surface p-4"
    >
      <Field
        label={texts.label}
        error={missing ? t.common.validation.required : undefined}
        className="min-w-0 flex-[3_1_260px]"
      >
        {(control) => (
          <Input
            {...control}
            name="label"
            autoComplete="off"
            maxLength={MAX_ACCOUNT_LABEL_LENGTH}
            placeholder={texts.labelPlaceholder}
            className="min-h-12"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
        )}
      </Field>
      <Button
        type="submit"
        variant="primary"
        loading={addAccount.isPending}
        className="min-h-12 flex-[1_1_140px] text-base"
      >
        {texts.add}
      </Button>
      <p className="basis-full text-sm text-fg-muted">{texts.hint}</p>
    </form>
  );
}
