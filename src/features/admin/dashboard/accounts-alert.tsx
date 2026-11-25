"use client";

/**
 * The red card (on the dashboard and, admin-only, at the top of the search
 * page) when live search needs an admin: the search computer is not running,
 * United refuses it, United banned one or more accounts, or an account is
 * waiting for its one-time code. Nothing is shown otherwise, and nothing for
 * people who may not manage the accounts.
 *
 * "Nobody is signed in" is deliberately not a reason to warn: a search signs an
 * account in by itself (the worker's auto sign-in), so members can still search.
 */
import { ButtonLink } from "@/components/ui/button";
import { accountsAwaitingCode, bannedAccounts } from "@/core/award-search";
import { useLiveSearchStatus } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { fill, plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";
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
  if (banned.length > 0) {
    const title = fill(plural(banned.length, { one: texts.one, other: texts.other }), {
      count: banned.length,
      accounts: banned.map((account) => account.label).join(", "),
    });
    return { title, body: texts.body };
  }

  // An account stalled on United's one-time-code screen needs a person to type
  // the code. Before this branch it was invisible here whenever another account
  // was still "ready", so the stalled sign-in went unnoticed.
  const awaitingCode = accountsAwaitingCode(status.data.worker);
  if (awaitingCode.length > 0) {
    const title = fill(
      plural(awaitingCode.length, { one: texts.codeOne, other: texts.codeOther }),
      {
        count: awaitingCode.length,
        accounts: awaitingCode.map((account) => account.label).join(", "),
      },
    );
    return { title, body: texts.codeBody };
  }

  // A signed-out account is no longer a reason to warn: the next search signs an
  // account in by itself, so the states above (which a search cannot fix) are
  // the only ones that surface here.
  return null;
}

export function AccountsAlert({ className }: { className?: string }) {
  const t = useT();
  const text = useAlertText();
  if (text === null) return null;

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 rounded-field border border-danger bg-surface px-3.5 py-3",
        className,
      )}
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
