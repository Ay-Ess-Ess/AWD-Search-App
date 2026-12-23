"use client";

/**
 * The "Add an account" pop-up and the one-time-code pop-up — the same window in
 * two moods.
 *
 * Adding an account: a name, the United email and the password, and one button
 * ("Log in & save account"). On press it creates the account, saves the sign-in
 * (encrypted on the server), and starts signing in on the search computer. The
 * window then watches the account live: a spinner while it signs in, a code
 * field if United asks for a one-time code, United's own words if something is
 * wrong, and a green "Signed in" when United shows flights.
 *
 * With `existingAccount`, it opens straight on the code step for an account that
 * already asked for a code during a later sign-in (the "Enter code" button on a
 * row).
 *
 * The password is never read back from the server: the field starts empty and
 * saving replaces whatever was stored.
 */
import { CircleCheck, RefreshCw, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Dropdown } from "@/components/ui/dropdown";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OtpInput } from "@/components/ui/otp-input";
import { otpLengthFor } from "@/core/airlines";
import { hasLiveSearch, type AwardAccount } from "@/core/award-search";
import type { Airline, Id } from "@/core/types";
import {
  useAddAwardAccount,
  useAirlines,
  useLiveSearchStatus,
  useOpenAccountSignIn,
  useSetAccountCredentials,
  useSubmitSignInCode,
} from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

type View = "form" | "working" | "code" | "ready" | "stored" | "failed";

/** The airline to pre-select: United when it is on, otherwise the first airline. */
function defaultAirlineCode(airlines: readonly Airline[]): string {
  const enabled = airlines.filter((airline) => airline.enabled);
  return enabled.find((airline) => hasLiveSearch(airline.code))?.code ?? enabled[0]?.code ?? "";
}

export function AddAccountDialog({
  open,
  onOpenChange,
  existingAccount = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the pop-up opens on the code step for this already-created account. */
  existingAccount?: AwardAccount | null;
}) {
  const t = useT();
  const texts = t.adminAccounts;
  const reportError = useReportError();
  const addAccount = useAddAwardAccount();
  const setCredentials = useSetAccountCredentials();
  const openSignIn = useOpenAccountSignIn();
  const submitCode = useSubmitSignInCode();
  const status = useLiveSearchStatus();
  const airlines = useAirlines();
  const enabledAirlines = (airlines.data ?? []).filter((airline) => airline.enabled);

  const [accountId, setAccountId] = useState<Id | null>(existingAccount?.id ?? null);
  const [mode, setMode] = useState<"form" | "progress" | "stored">(
    existingAccount ? "progress" : "form",
  );
  const [airlineCode, setAirlineCode] = useState(existingAccount?.airlineCode ?? "");
  const [label, setLabel] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({ label: false, email: false, password: false });
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(false);
  const [starting, setStarting] = useState(false);

  // Start fresh each time it opens (React's recommended alternative to an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAccountId(existingAccount?.id ?? null);
      setMode(existingAccount ? "progress" : "form");
      setAirlineCode(existingAccount?.airlineCode ?? "");
      setLabel("");
      setEmail("");
      setPassword("");
      setErrors({ label: false, email: false, password: false });
      setCode("");
      setCodeError(false);
      setStarting(false);
    }
  }

  const data = status.data;
  const worker = data?.online === true ? data.worker : null;
  const watched =
    accountId !== null && worker !== null
      ? (worker.accounts.find((account) => account.id === accountId) ?? null)
      : null;
  const machineBlocked = worker !== null && worker.machineBlock !== null;
  const displayLabel = watched?.label ?? existingAccount?.label ?? label;

  const effectiveAirlineCode = airlineCode || defaultAirlineCode(airlines.data ?? []);
  const isLiveSearch = hasLiveSearch(effectiveAirlineCode);
  const airlineName =
    (airlines.data ?? []).find((airline) => airline.code === effectiveAirlineCode)?.name ??
    effectiveAirlineCode;
  // Length of this airline's one-time code (United 6, Qatar 5), so the box shows
  // the right number of slots and submit waits for exactly that many digits.
  const codeLength = otpLengthFor(effectiveAirlineCode);

  let view: View;
  if (mode === "form") {
    view = "form";
  } else if (mode === "stored") {
    view = "stored";
  } else if (watched === null || watched.state === "signing_in") {
    view = "working";
  } else if (watched.state === "awaiting_code") {
    view = "code";
  } else if (watched.state === "ready") {
    view = "ready";
  } else {
    view = "failed"; // needs_sign_in (an error or a timeout) or banned
  }

  const codeBusy = submitCode.isPending;
  const closeLocked = starting || codeBusy;

  function requestClose(next: boolean) {
    if (closeLocked && !next) return;
    onOpenChange(next);
  }

  async function handleStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (starting) return;
    const trimmedLabel = label.trim();
    const trimmedEmail = email.trim();
    const next = {
      label: trimmedLabel === "",
      email: trimmedEmail === "",
      password: password === "",
    };
    setErrors(next);
    if (next.label || next.email || next.password) return;

    setStarting(true);
    try {
      let id = accountId;
      if (id === null) {
        id = (await addAccount.mutateAsync({ label: trimmedLabel, airlineCode: effectiveAirlineCode }))
          .id;
        setAccountId(id);
      }
      await setCredentials.mutateAsync({ accountId: id, email: trimmedEmail, password });
      // Only airlines with live search can be signed in; others are just kept.
      if (isLiveSearch) {
        await openSignIn.mutateAsync(id);
        setMode("progress");
      } else {
        setMode("stored");
      }
    } catch (error) {
      reportError(error);
    } finally {
      setStarting(false);
    }
  }

  async function handleSubmitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (codeBusy || accountId === null) return;
    const trimmed = code.trim();
    setCodeError(trimmed.length < codeLength);
    if (trimmed.length < codeLength) return;
    try {
      await submitCode.mutateAsync({ accountId, code: trimmed });
      setCode("");
    } catch (error) {
      reportError(error);
    }
  }

  async function handleTryAgain() {
    if (accountId === null || openSignIn.isPending) return;
    try {
      await openSignIn.mutateAsync(accountId);
    } catch (error) {
      reportError(error);
    }
  }

  const title = existingAccount
    ? fill(texts.code.title, { label: existingAccount.label })
    : texts.addDialog.title;
  const description = existingAccount
    ? fill(texts.code.body, { airline: airlineName })
    : texts.addDialog.body;

  return (
    <Dialog
      open={open}
      onOpenChange={requestClose}
      title={title}
      description={description}
      footer={footerFor()}
    >
      {bodyFor()}
    </Dialog>
  );

  function bodyFor() {
    switch (view) {
      case "form":
        return (
          <form id="add-account-form" noValidate onSubmit={handleStart} className="space-y-4">
            {enabledAirlines.length > 0 ? (
              <Field label={texts.addDialog.airlineLabel}>
                {(control) => (
                  <Dropdown
                    {...control}
                    value={effectiveAirlineCode}
                    onValueChange={setAirlineCode}
                    options={enabledAirlines.map((airline) => ({
                      value: airline.code,
                      label: airline.name,
                    }))}
                  />
                )}
              </Field>
            ) : null}
            {!isLiveSearch ? (
              <p className="text-sm text-fg-muted">
                {fill(texts.noLiveSearch, { airline: airlineName })}
              </p>
            ) : null}
            <Field
              label={texts.addDialog.nameLabel}
              error={errors.label ? texts.addDialog.nameRequired : undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  name="account-name"
                  autoComplete="off"
                  placeholder={texts.addDialog.namePlaceholder}
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                />
              )}
            </Field>
            <Field
              label={texts.addDialog.emailLabel}
              error={errors.email ? texts.addDialog.emailRequired : undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  type="text"
                  name="united-email"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={texts.addDialog.emailPlaceholder}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              )}
            </Field>
            <Field
              label={texts.addDialog.passwordLabel}
              error={errors.password ? texts.addDialog.passwordRequired : undefined}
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
        );

      case "working":
        return (
          <div className="flex items-start gap-3 text-sm">
            <RefreshCw className="mt-0.5 size-5 shrink-0 animate-spin text-fg-muted" aria-hidden />
            <p className="text-fg-muted">{watched?.signInMessage ?? texts.addDialog.working}</p>
          </div>
        );

      case "code":
        return (
          <form
            id="add-code-form"
            noValidate
            onSubmit={handleSubmitCode}
            className="flex flex-col items-center gap-3 py-2 text-center"
          >
            <Field label={texts.code.label} error={codeError ? texts.code.required : undefined}>
              {(control) => (
                <OtpInput
                  {...control}
                  label={texts.code.label}
                  value={code}
                  onChange={setCode}
                  length={codeLength}
                  groupSize={codeLength}
                  disabled={codeBusy}
                  autoFocus
                />
              )}
            </Field>
          </form>
        );

      case "ready":
        return (
          <div className="flex items-start gap-3 text-sm">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <p className="font-bold text-success">
              {fill(texts.addDialog.ready, { label: displayLabel })}
            </p>
          </div>
        );

      case "stored":
        return (
          <div className="flex items-start gap-3 text-sm">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <p className="text-fg-muted">
              {fill(texts.addDialog.stored, { airline: airlineName })}
            </p>
          </div>
        );

      case "failed":
        return (
          <div className="flex items-start gap-3 text-sm">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
            <div className="space-y-1">
              <p className="font-bold text-danger">{texts.addDialog.failedTitle}</p>
              <p className="text-fg-muted">
                {machineBlocked ? texts.addDialog.machineBlocked : texts.addDialog.failed}
              </p>
              {watched?.signInMessage ? (
                <p className="text-fg-muted">
                  {fill(texts.unitedSaid, { message: watched.signInMessage })}
                </p>
              ) : null}
            </div>
          </div>
        );
    }
  }

  function footerFor() {
    switch (view) {
      case "form":
        return (
          <>
            <Button variant="secondary" disabled={starting} onClick={() => requestClose(false)}>
              {t.ui.cancel}
            </Button>
            <Button type="submit" form="add-account-form" variant="primary" loading={starting}>
              {isLiveSearch ? texts.addDialog.submit : texts.addDialog.submitStore}
            </Button>
          </>
        );

      case "working":
        return (
          <Button variant="secondary" onClick={() => requestClose(false)}>
            {t.ui.close}
          </Button>
        );

      case "code":
        return (
          <>
            <Button variant="secondary" disabled={codeBusy} onClick={() => requestClose(false)}>
              {t.ui.cancel}
            </Button>
            <Button type="submit" form="add-code-form" variant="primary" loading={codeBusy}>
              {texts.code.submit}
            </Button>
          </>
        );

      case "ready":
      case "stored":
        return (
          <Button variant="primary" onClick={() => requestClose(false)}>
            {texts.addDialog.done}
          </Button>
        );

      case "failed":
        return (
          <>
            <Button variant="secondary" onClick={() => requestClose(false)}>
              {t.ui.close}
            </Button>
            <Button variant="secondary" onClick={() => setMode("form")}>
              {texts.addDialog.editDetails}
            </Button>
            <Button variant="primary" loading={openSignIn.isPending} onClick={handleTryAgain}>
              {texts.addDialog.tryAgain}
            </Button>
          </>
        );
    }
  }
}
