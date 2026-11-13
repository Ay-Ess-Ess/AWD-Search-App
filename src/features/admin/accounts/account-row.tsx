"use client";

/**
 * One United account: a light and the state in words (red when United banned
 * it, with United's own words), today's searches, whether its Chrome window
 * is open and when it closes, and what fits the state: "Sign in" (opens its
 * window on the search computer), "Close window", "Clear ban" and the ×
 * that removes the account.
 */
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import type { AwardAccount, AwardAccountState } from "@/core/award-search";
import { formatRelativeTime } from "@/core/format";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";

const STATE_TONES: Record<AwardAccountState, StatusTone> = {
  needs_sign_in: "warning",
  signing_in: "warning",
  ready: "success",
  banned: "danger",
};

const STATE_TEXT_CLASSES: Record<AwardAccountState, string> = {
  needs_sign_in: "text-warning",
  signing_in: "text-warning",
  ready: "text-success",
  banned: "text-danger",
};

export type AccountRequest =
  | { kind: "sign_in"; account: AwardAccount }
  | { kind: "close_window"; account: AwardAccount }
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
  const said = account.signInMessage ? (
    <p className="text-fg-muted">{fill(texts.unitedSaid, { message: account.signInMessage })}</p>
  ) : null;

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
          {account.bannedMessage ? (
            <p className="text-fg-muted">
              {fill(texts.unitedSaid, { message: account.bannedMessage })}
            </p>
          ) : null}
        </div>
      );
    case "needs_sign_in":
    case "signing_in":
      return (
        <div className="mt-1 space-y-0.5 text-sm">
          <p className="text-fg-muted">{texts.hints[account.state]}</p>
          {said}
        </div>
      );
    case "ready": {
      const usage = [
        fill(texts.searchesToday, { count: account.searchesToday, limit: dailyLimit }),
        account.lastSearchAt === null
          ? texts.neverSearched
          : fill(texts.lastSearch, { time: formatRelativeTime(account.lastSearchAt, now) }),
        account.windowClosesAt === null
          ? texts.windowClosed
          : fill(texts.windowOpen, { time: formatRelativeTime(account.windowClosesAt, now) }),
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
  const stateText = texts.states[account.state];
  const isBanned = account.state === "banned";

  return (
    <li
      className={cn(
        "-mt-px flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-border px-4 py-3",
        isBanned && "bg-danger/5",
      )}
    >
      <div className="min-w-0 flex-[2_1_260px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StatusDot tone={STATE_TONES[account.state]} label={stateText} />
          <span className="font-extrabold">{account.label}</span>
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
            variant={account.state === "needs_sign_in" ? "primary" : "secondary"}
            className="min-h-10"
            aria-label={fill(texts.signInFor, { label: account.label })}
            disabled={busy || account.state === "signing_in"}
            loading={busy}
            onClick={() => onAsk({ kind: "sign_in", account })}
          >
            {texts.signIn}
          </Button>
        )}
        {account.windowClosesAt !== null && account.state === "ready" ? (
          <Button
            size="sm"
            className="min-h-10"
            aria-label={fill(texts.closeWindowFor, { label: account.label })}
            disabled={busy}
            onClick={() => onAsk({ kind: "close_window", account })}
          >
            {texts.closeWindow}
          </Button>
        ) : null}
        <IconButton
          variant="secondary"
          label={fill(texts.removeFor, { label: account.label })}
          disabled={busy || account.state === "signing_in"}
          onClick={() => onAsk({ kind: "remove", account })}
          className="not-disabled:hover:border-danger not-disabled:hover:text-danger"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}
