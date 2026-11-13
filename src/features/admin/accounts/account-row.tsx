"use client";

/**
 * One United account: a light and the state in words (red when United banned
 * it, with United's own words), the masked member number, today's searches
 * against the daily limit, and what fits the state: the code box while
 * United waits for a code, "Change password", "Sign in now", "Clear ban"
 * and the × that removes the account.
 */
import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { useToast } from "@/components/ui/toast";
import type { AwardAccount, AwardAccountState } from "@/core/award-search";
import { formatRelativeTime } from "@/core/format";
import { useChangeAccountPassword } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { useReportError } from "@/lib/use-report-error";
import { AccountForm } from "./account-form";
import { CodeForm } from "./code-form";

const STATE_TONES: Record<AwardAccountState, StatusTone> = {
  ready: "success",
  signing_in: "warning",
  needs_code: "warning",
  needs_password: "danger",
  banned: "danger",
};

const STATE_TEXT_CLASSES: Record<AwardAccountState, string> = {
  ready: "text-success",
  signing_in: "text-warning",
  needs_code: "text-warning",
  needs_password: "text-danger",
  banned: "text-danger",
};

export type AccountRequest =
  | { kind: "sign_in"; account: AwardAccount }
  | { kind: "clear_ban"; account: AwardAccount }
  | { kind: "remove"; account: AwardAccount };

function StateDetails({
  account,
  dailyLimit,
  now,
}: {
  account: AwardAccount;
  dailyLimit: number;
  now: Date;
}) {
  const t = useT();
  const texts = t.adminAccounts;
  const said = (message: string | null) =>
    message ? <p className="text-fg-muted">{fill(texts.unitedSaid, { message })}</p> : null;

  switch (account.state) {
    case "banned":
      return (
        <div className="mt-1 space-y-0.5 text-sm">
          <p className="font-bold text-danger">
            {account.bannedReason !== null ? texts.banReasons[account.bannedReason] : null}{" "}
            {account.bannedAt !== null
              ? fill(texts.bannedAt, { time: formatRelativeTime(account.bannedAt, now) })
              : null}
          </p>
          {said(account.bannedMessage)}
        </div>
      );
    case "signing_in":
    case "needs_code":
    case "needs_password":
      return (
        <div className="mt-1 space-y-0.5 text-sm">
          <p className="text-fg-muted">{texts.hints[account.state]}</p>
          {said(account.signInMessage)}
          {account.state === "needs_code" ? <CodeForm account={account} /> : null}
        </div>
      );
    case "ready": {
      const usage = [
        fill(texts.searchesToday, { count: account.searchesToday, limit: dailyLimit }),
        account.lastSearchAt === null
          ? texts.neverSearched
          : fill(texts.lastSearch, { time: formatRelativeTime(account.lastSearchAt, now) }),
      ].join(" · ");
      return <p className="mt-1 text-sm text-fg-muted">{usage}</p>;
    }
  }
}

export function AccountRow({
  account,
  dailyLimit,
  now,
  busy,
  onAsk,
}: {
  account: AwardAccount;
  dailyLimit: number;
  now: Date;
  /** True while a request about this account is running. */
  busy: boolean;
  onAsk: (request: AccountRequest) => void;
}) {
  const t = useT();
  const texts = t.adminAccounts;
  const toast = useToast();
  const reportError = useReportError();
  const changePassword = useChangeAccountPassword();
  const [editing, setEditing] = useState(false);
  const stateText = texts.states[account.state];
  const isBanned = account.state === "banned";
  const signingIn = account.state === "signing_in";

  return (
    <li
      className={cn(
        "-mt-px border-t border-border px-4 py-3",
        (isBanned || account.state === "needs_password") && "bg-danger/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="min-w-0 flex-[2_1_260px]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <StatusDot tone={STATE_TONES[account.state]} label={stateText} />
            <span className="font-extrabold">{account.label}</span>
            {account.memberHint ? (
              <span className="font-mono text-sm text-fg-muted">{account.memberHint}</span>
            ) : null}
            <span className={cn("text-sm font-bold", STATE_TEXT_CLASSES[account.state])}>
              {stateText}
            </span>
          </div>
          <StateDetails account={account} dailyLimit={dailyLimit} now={now} />
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {isBanned ? (
            <Button
              size="sm"
              className="min-h-10"
              aria-label={fill(texts.clearBanFor, { label: account.label })}
              disabled={busy}
              onClick={() => onAsk({ kind: "clear_ban", account })}
            >
              {texts.clearBan}
            </Button>
          ) : (
            <Button
              size="sm"
              className="min-h-10"
              aria-label={fill(texts.signInNowFor, { label: account.label })}
              disabled={busy || signingIn}
              loading={busy}
              onClick={() => onAsk({ kind: "sign_in", account })}
            >
              {texts.signInNow}
            </Button>
          )}
          <Button
            size="sm"
            variant={account.state === "needs_password" ? "primary" : "secondary"}
            className="min-h-10"
            aria-label={fill(texts.changePasswordFor, { label: account.label })}
            aria-expanded={editing}
            disabled={signingIn}
            onClick={() => setEditing((open) => !open)}
          >
            {texts.changePassword}
          </Button>
          <IconButton
            variant="secondary"
            label={fill(texts.removeFor, { label: account.label })}
            disabled={busy || signingIn}
            onClick={() => onAsk({ kind: "remove", account })}
            className="not-disabled:hover:border-danger not-disabled:hover:text-danger"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {editing ? (
        <AccountForm
          title={fill(texts.form.changeTitle, { label: account.label })}
          initialLabel={account.label}
          submitLabel={texts.form.save}
          busy={changePassword.isPending}
          onCancel={() => setEditing(false)}
          className="mt-3 rounded-field border border-border bg-bg p-3"
          onSubmit={async (input) => {
            try {
              await changePassword.mutateAsync({ accountId: account.id, account: input });
              toast.show({
                title: fill(texts.form.changed, { label: input.label }),
                tone: "success",
              });
              setEditing(false);
              return true;
            } catch (error) {
              reportError(error);
              return false;
            }
          }}
        />
      ) : null}
    </li>
  );
}
