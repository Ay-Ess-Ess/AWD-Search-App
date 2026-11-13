"use client";

/**
 * The sign-in form, shown in place of a page while nobody is signed in (on
 * the database only; demo data signs in by itself). After signing in, the
 * page the person opened appears in its place, so they stay where they were.
 */
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fieldErrors, signInSchema, type ValidationMessageKey } from "@/core/validation";
import { useT } from "@/i18n";
import { errorMessage } from "@/lib/error-message";
import { useAuth } from "./auth-provider";

type SignInErrors = Partial<Record<string, ValidationMessageKey>>;

export function SignInForm() {
  const t = useT();
  const texts = t.account.signIn;
  const { signIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<SignInErrors>({});
  /** The answer to the last attempt, e.g. "The email or password is not correct." */
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function errorText(field: "email" | "password"): string | undefined {
    const key = errors[field];
    return key === undefined ? undefined : t.common.validation[key];
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const checked = signInSchema.safeParse({ email, password });
    if (!checked.success) {
      setErrors(fieldErrors(checked.error));
      return;
    }
    setErrors({});
    setFailure(null);
    setBusy(true);
    try {
      await signIn(checked.data.email, checked.data.password);
    } catch (error) {
      setFailure(errorMessage(t, error));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-[clamp(14px,3vw,28px)] py-[clamp(32px,8vw,80px)]">
      <h1 className="text-[clamp(28px,4vw,38px)] leading-tight font-extrabold tracking-[-0.03em]">
        {texts.title}
      </h1>
      <p className="mt-2 text-fg-muted">{texts.description}</p>

      {/* noValidate: the checks and their messages come from signInSchema, not from the browser. */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-6 grid gap-4 rounded-panel border border-border bg-surface p-[clamp(16px,3vw,24px)]"
      >
        <Field label={texts.email} error={errorText("email")}>
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </Field>
        <Field label={texts.password} error={errorText("password")}>
          {(control) => (
            <Input
              {...control}
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>

        {/* Always on the page, so screen readers announce the text when it appears. */}
        <p role="status" className="text-sm font-semibold text-danger empty:hidden">
          {failure}
        </p>

        <Button type="submit" variant="primary" size="lg" loading={busy}>
          {texts.submit}
        </Button>
      </form>
    </div>
  );
}
