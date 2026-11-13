"use client";

import { FlaskConical } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { Field } from "@/components/ui/field";
import { Popover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import type { ExtensionState } from "@/core/types";
import { useDemoReset, useDemoSetExtensionState, useExtensionStatus } from "@/data/hooks";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/data/mock";
import { useAuth, useCurrentUser } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { errorMessage } from "@/lib/error-message";

const EXTENSION_STATES: readonly ExtensionState[] = [
  "ready",
  "signed_out",
  "outdated",
  "not_installed",
];

/**
 * Shown only while the site runs on demo data. The pill names the person the
 * site is showing (there is no sign-in page yet); its panel switches to
 * another person, pretends the extension is in another state, and starts
 * over. None of this exists once the real backend is connected.
 */
export function DemoControls() {
  const t = useT();
  const toast = useToast();
  const user = useCurrentUser();
  const { signIn } = useAuth();
  const extension = useExtensionStatus();
  const setExtensionState = useDemoSetExtensionState();
  const reset = useDemoReset();

  function reportError(error: unknown) {
    toast.show({ title: errorMessage(t, error), tone: "danger" });
  }

  function viewAs(email: string) {
    signIn(email, DEMO_PASSWORD).catch(reportError);
  }

  function chooseExtensionState(value: string) {
    const state = EXTENSION_STATES.find((option) => option === value);
    if (state) setExtensionState.mutate(state, { onError: reportError });
  }

  function resetDemo() {
    reset.mutate(undefined, {
      onSuccess: () => toast.show({ title: t.common.demo.resetDone, tone: "success" }),
      onError: reportError,
    });
  }

  return (
    <Popover
      title={t.common.demo.controls}
      align="end"
      trigger={
        <button
          type="button"
          aria-label={`${t.common.demo.badge}: ${user.name}`}
          // It may shrink (the name is cut short) so the bar fits a phone, where the
          // admin panel's longer brand leaves less room. `shrink!` beats the
          // button's own `shrink-0`.
          className={buttonClasses({
            variant: "pill",
            size: "sm",
            className: "max-w-56 min-w-0 shrink!",
          })}
        >
          <FlaskConical className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span className="truncate">{user.name}</span>
        </button>
      }
    >
      <div className="grid w-72 gap-4">
        <div>
          <div className="font-extrabold">{t.common.demo.badge}</div>
          <p className="mt-0.5 text-sm text-fg-muted">{t.common.demo.explanation}</p>
        </div>

        <Field label={t.common.demo.role}>
          {(control) => (
            <Dropdown
              {...control}
              value={user.email}
              onValueChange={viewAs}
              options={DEMO_ACCOUNTS.map((account) => ({
                value: account.email,
                label: account.name,
                description: t.common.roles[account.role],
              }))}
            />
          )}
        </Field>

        <Field label={t.common.demo.extension}>
          {(control) => (
            <Dropdown
              {...control}
              value={extension.data?.state ?? "ready"}
              onValueChange={chooseExtensionState}
              disabled={extension.isPending}
              options={EXTENSION_STATES.map((state) => ({
                value: state,
                label: t.common.demo.extensionStates[state],
              }))}
            />
          )}
        </Field>

        <Button className="w-full" loading={reset.isPending} onClick={resetDemo}>
          {t.common.demo.reset}
        </Button>
      </div>
    </Popover>
  );
}
