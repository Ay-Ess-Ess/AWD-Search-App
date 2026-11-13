"use client";

/**
 * The account form of Admin → United accounts: a name, the MileagePlus
 * number (or email) and the password. Used to add an account (the box at the
 * top of the page) and to change an account's password (inside its row).
 * The password is sent to the search computer, which keeps it encrypted;
 * it is never shown again.
 */
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  MAX_ACCOUNT_LABEL_LENGTH,
  MAX_MEMBER_ID_LENGTH,
  MAX_PASSWORD_LENGTH,
  type AwardAccountInput,
} from "@/core/award-search";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

type FieldName = keyof AwardAccountInput;

export function AccountForm({
  title,
  initialLabel = "",
  submitLabel,
  busy,
  onSubmit,
  onCancel,
  className,
}: {
  /** Names the form for screen readers. */
  title: string;
  initialLabel?: string;
  submitLabel: string;
  busy: boolean;
  /** Called with the checked values; resolves true when they were saved (the form then empties). */
  onSubmit: (input: AwardAccountInput) => Promise<boolean>;
  onCancel?: () => void;
  className?: string;
}) {
  const t = useT();
  const texts = t.adminAccounts.form;
  const [label, setLabel] = useState(initialLabel);
  const [memberId, setMemberId] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState<ReadonlySet<FieldName>>(new Set());

  function errorFor(field: FieldName): string | undefined {
    return missing.has(field) ? t.common.validation.required : undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const input: AwardAccountInput = { label: label.trim(), memberId: memberId.trim(), password };
    const empty = new Set(
      (Object.keys(input) as FieldName[]).filter((field) => input[field] === ""),
    );
    setMissing(empty);
    if (empty.size > 0) return;
    if (await onSubmit(input)) {
      setLabel(initialLabel);
      setMemberId("");
      setPassword("");
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      aria-label={title}
      className={cn("flex flex-wrap items-end gap-x-3.5 gap-y-2.5", className)}
    >
      <Field label={texts.label} error={errorFor("label")} className="min-w-0 flex-[1_1_180px]">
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
      <Field
        label={texts.memberId}
        error={errorFor("memberId")}
        className="min-w-0 flex-[1_1_200px]"
      >
        {(control) => (
          <Input
            {...control}
            name="memberId"
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_MEMBER_ID_LENGTH}
            placeholder={texts.memberIdPlaceholder}
            className="min-h-12 font-mono"
            value={memberId}
            onChange={(event) => setMemberId(event.target.value)}
          />
        )}
      </Field>
      <Field
        label={texts.password}
        error={errorFor("password")}
        className="min-w-0 flex-[1_1_180px]"
      >
        {(control) => (
          <Input
            {...control}
            type="password"
            name="password"
            // "new-password" keeps the browser from filling in the admin's own saved password.
            autoComplete="new-password"
            maxLength={MAX_PASSWORD_LENGTH}
            className="min-h-12"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-[1_1_140px] gap-2">
        {onCancel ? (
          <Button className="min-h-12" disabled={busy} onClick={onCancel}>
            {texts.cancel}
          </Button>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          className="min-h-12 flex-1 text-base"
        >
          {submitLabel}
        </Button>
      </div>
      <p className="basis-full text-sm text-fg-muted">{texts.hint}</p>
    </form>
  );
}
