"use client";

/**
 * The red card at the top of the dashboard when live search needs an admin:
 * United banned one or more accounts, refuses the search computer or waits
 * for a verification code, or the search computer is not running. Nothing
 * is shown otherwise, and nothing for people who may not manage the accounts.
 */
import { ButtonLink } from "@/components/ui/button";
import { bannedAccounts } from "@/core/award-search";
import { useLiveSearchStatus } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { fill, plural, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

function useAlertText(): { title: string; body: string } | null {
  const t = useT();
  const texts = t.adminAccounts.alert;
  const canManageAccounts = useCan("accounts.manage");
  const status = useLiveSearchStatus(canManageAccounts);

  if (!canManageAccounts || status.data === undefined) return null;
  if (!status.data.online) return { title: texts.offline, body: texts.offlineBody };
  if (status.data.worker.machineBlock !== null) {
    return { title: texts.machine, body: texts.machineBody };
  }
  const banned = bannedAccounts(status.data.worker);
  if (banned.length === 0) {
    const waiting = status.data.worker.accounts.filter((account) => account.state === "needs_code");
    if (waiting.length === 0) return null;
    return {
      title: texts.code,
      body: fill(texts.codeBody, { accounts: waiting.map((account) => account.label).join(", ") }),
    };
  }
  const title = fill(plural(banned.length, { one: texts.one, other: texts.other }), {
    count: banned.length,
    accounts: banned.map((account) => account.label).join(", "),
  });
  return { title, body: texts.body };
}

export function AccountsAlert() {
  const t = useT();
  const text = useAlertText();
  if (text === null) return null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 rounded-field border border-danger bg-surface px-3.5 py-3"
    >
      <div className="min-w-0">
        <div className="font-extrabold text-danger">{text.title}</div>
        <div className="text-sm text-fg-muted">{text.body}</div>
      </div>
      <ButtonLink href={ROUTES.manageAccounts} size="sm">
        {t.adminAccounts.alert.action}
      </ButtonLink>
    </div>
  );
}
