"use client";

/**
 * The dialog for an account's saved sign-in: the United email and password the
 * worker types into United's box so nobody signs in by hand. The password is
 * encrypted on the server and never read back, so the field always starts
 * empty; saving replaces whatever was stored. When a sign-in is already saved,
 * a "Remove" button forgets it.
 */
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { AwardAccount } from "@/core/award-search";
import { useClearAccountCredentials, useSetAccountCredentials } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

export function CredentialsDialog({
  account,
  open,
  onOpenChange,
}: {
  account: AwardAccount;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const texts = t.adminAccounts.credentials;
  const toast = useToast();
  const reportError = useReportError();
  const setCredentials = useSetAccountCredentials();
  const clearCredentials = useClearAccountCredentials();

  const hasSaved = Boolean(account.credentialEmail);
  const [email, setEmail] = useState(account.credentialEmail ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email: boolean; password: boolean }>({
    email: false,
    password: false,
  });

  // Start fresh each time it opens: the email prefilled, the password empty.
  // Adjusting state while rendering on an open→close change is React's
  // recommended alternative to doing it in an effect.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setEmail(account.credentialEmail ?? "");
      setPassword("");
      setErrors({ email: false, password: false });
    }
  }

  const busy = setCredentials.isPending || clearCredentials.isPending;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmedEmail = email.trim();
    const nextErrors = { email: trimmedEmail === "", password: password === "" };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;
    setCredentials.mutate(
      { accountId: account.id, email: trimmedEmail, password },
      {
        onSuccess: () => {
          toast.show({ title: fill(texts.saved, { label: account.label }), tone: "success" });
          onOpenChange(false);
        },
        onError: reportError,
      },
    );
  }

  function handleRemove() {
    if (busy) return;
    clearCredentials.mutate(account.id, {
      onSuccess: () => {
        toast.show({ title: fill(texts.removed, { label: account.label }), tone: "neutral" });
        onOpenChange(false);
      },
      onError: reportError,
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
      title={fill(texts.title, { label: account.label })}
      description={texts.body}
      footer={
        <>
          {hasSaved ? (
            <Button
              variant="secondary"
              className="mr-auto"
              disabled={busy}
              loading={clearCredentials.isPending}
              onClick={handleRemove}
            >
              {texts.remove}
            </Button>
          ) : null}
          <Button variant="secondary" disabled={busy} onClick={() => onOpenChange(false)}>
            {t.ui.cancel}
          </Button>
          <Button
            type="submit"
            form="credentials-form"
            variant="primary"
            loading={setCredentials.isPending}
            disabled={busy}
          >
            {texts.save}
          </Button>
        </>
      }
    >
      <form id="credentials-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        <Field
          label={texts.emailLabel}
          error={errors.email ? texts.emailRequired : undefined}
        >
          {(control) => (
            <Input
              {...control}
              type="text"
              name="united-email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={texts.emailPlaceholder}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </Field>
        <Field
          label={texts.passwordLabel}
          hint={hasSaved ? texts.passwordHint : undefined}
          error={errors.password ? texts.passwordRequired : undefined}
        >
          {(control) => (
            <Input
              {...control}
              type="password"
              name="united-password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
