"use client";

/**
 * The account button in the top bar (on the database; demo data has its own
 * menu). It names the signed-in person; its panel changes their password and
 * signs them out.
 */
import { UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { newPasswordSchema } from "@/core/validation";
import { useChangePassword } from "@/data/hooks";
import { useAuth, useCurrentUser } from "@/features/auth/auth-provider";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

function ChangePasswordForm() {
  const t = useT();
  const texts = t.account.menu;
  const toast = useToast();
  const reportError = useReportError();
  const changePassword = useChangePassword();

  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [repeatError, setRepeatError] = useState<string | undefined>(undefined);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changePassword.isPending) return;

    const checked = newPasswordSchema.safeParse(password);
    setPasswordError(checked.success ? undefined : t.common.validation.password);
    setRepeatError(checked.success && repeat !== password ? texts.mismatch : undefined);
    if (!checked.success || repeat !== password) return;

    changePassword.mutate(password, {
      onSuccess: () => {
        toast.show({ title: texts.saved, tone: "success" });
        setPassword("");
        setRepeat("");
      },
      onError: reportError,
    });
  }

  return (
    // noValidate: the length rule and its message come from newPasswordSchema.
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label={texts.changePassword}
      className="grid gap-3"
    >
      <div className="label-caps">{texts.changePassword}</div>
      <Field label={texts.newPassword} hint={t.common.validation.password} error={passwordError}>
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <Field label={texts.repeatPassword} error={repeatError}>
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" loading={changePassword.isPending}>
        {texts.save}
      </Button>
    </form>
  );
}

export function AccountMenu() {
  const t = useT();
  const texts = t.account.menu;
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const reportError = useReportError();
  const [signingOut, setSigningOut] = useState(false);

  function handleSignOut() {
    setSigningOut(true);
    signOut().catch((error: unknown) => {
      setSigningOut(false);
      reportError(error);
    });
  }

  return (
    <Popover
      title={texts.title}
      align="end"
      trigger={
        <button
          type="button"
          aria-label={fill(texts.label, { name: user.name })}
          // It may shrink (the name is cut short) so the bar fits a phone.
          // `shrink!` beats the button's own `shrink-0`.
          className={buttonClasses({
            variant: "pill",
            size: "sm",
            className: "max-w-56 min-w-0 shrink!",
          })}
        >
          <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{user.name}</span>
        </button>
      }
    >
      <div className="grid w-72 gap-4">
        <div className="min-w-0">
          <div className="truncate font-extrabold">{user.name}</div>
          <div className="truncate text-sm text-fg-muted">{user.email}</div>
          <div className="text-sm text-fg-muted">{t.common.roles[user.role]}</div>
        </div>

        <ChangePasswordForm />

        <Button variant="secondary" className="w-full" loading={signingOut} onClick={handleSignOut}>
          {texts.signOut}
        </Button>
      </div>
    </Popover>
  );
}
