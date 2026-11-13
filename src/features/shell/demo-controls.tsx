"use client";

import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Popover } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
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
 * Shown only while the site runs on demo data. It lets you look at the
 * product as another role, pretend the extension is in another state, and
 * start over. None of this exists once the real backend is connected.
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
          className="flex h-7 items-center gap-1.5 rounded-md bg-warning-soft px-2 text-xs font-medium text-warning hover:brightness-95"
        >
          <FlaskConical className="size-3.5" aria-hidden="true" />
          {t.common.demo.badge}
        </button>
      }
    >
      <div className="w-72 space-y-4">
        <p className="text-sm text-fg-muted">{t.common.demo.explanation}</p>

        <Field label={t.common.demo.role}>
          {(control) => (
            <Select
              {...control}
              value={user.email}
              onValueChange={viewAs}
              options={DEMO_ACCOUNTS.map((account) => ({
                value: account.email,
                label: `${account.name} · ${t.common.roles[account.role]}`,
              }))}
            />
          )}
        </Field>

        <Field label={t.common.demo.extension}>
          {(control) => (
            <Select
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
