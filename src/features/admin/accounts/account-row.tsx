"use client";

/**
 * One United account: a light and the state in words (red when United banned
 * it, with United's own words), today's searches, a badge for whether its
 * Chrome window is open on the search computer right now (and when it closes),
 * and what fits the state: "Sign in" (opens its window on the search computer),
 * "Close window", "Clear ban" and the × that removes the account.
 */
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import type { AwardAccount, AwardAccountState } from "@/core/award-search";
import { formatRelativeTime } from "@/core/format";
import { fill, plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";

const STATE_TONES: Record<AwardAccountState, StatusTone> = {
  needs_sign_in: "warning",
  signing_in: "warning",
  awaiting_code: "warning",
  ready: "success",
  banned: "danger",
};

const STATE_TEXT_CLASSES: Record<AwardAccountState, string> = {
  needs_sign_in: "text-warning",
  signing_in: "text-warning",
  awaiting_code: "text-warning",
  ready: "text-success",
  banned: "text-danger",
};

export type AccountRequest =
  | { kind: "sign_in"; account: AwardAccount }
  | { kind: "enter_code"; account: AwardAccount }
  | { kind: "close_window"; account: AwardAccount }
  | { kind: "clear_ban"; account: AwardAccount }
  | { kind: "credentials"; account: AwardAccount }
  | { kind: "remove"; account: AwardAccount };

/**
 * Whether the account's real browser window is open on the search computer
 * right now: green when it is (with the close countdown), grey when it is not.
 * This is the honest answer to "is Chrome open for this account?", separate from
 * whether United still has it signed in.
 */
function WindowBadge({ account, now }: { account: AwardAccount; now: Date }) {
  const t = useT();
  const texts = t.adminAccounts.window;
  const open = account.windowOpen;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold",
        open
          ? "border-success/40 bg-success/10 text-success"
          : "border-border bg-sunken text-fg-muted",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", open ? "bg-success" : "bg-fg-muted/60")}
      />
      {open ? texts.open : texts.closed}
      {open && account.windowClosesAt !== null ? (
        <span className="font-medium opacity-80">
          · {fill(texts.closesIn, { time: formatRelativeTime(account.windowClosesAt, now) })}
        </span>
      ) : null}
    </span>
  );
}

function StateDetails({
  account,
  liveSearch,
  now,
}: {
  account: AwardAccount;
  /** False for an airline without live search: it cannot sign in, so no hints. */
  liveSearch: boolean;
  now: Date;
}) {
  const t = useT();
  const texts = t.adminAccounts;
  const said = account.signInMessage ? (
    <p className="text-fg-muted">{fill(texts.unitedSaid, { message: account.signInMessage })}</p>
  ) : null;

  // An airline without live search only ever shows its saved sign-in; the group
  // header explains why there is no "Sign in".
  if (!liveSearch && account.state !== "banned") {
    return said ? <div className="mt-1 space-y-0.5 text-sm">{said}</div> : null;
  }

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
    case "awaiting_code":
      return (
        <div className="mt-1 space-y-0.5 text-sm">
          <p className="text-fg-muted">{texts.hints[account.state]}</p>
          {said}
        </div>
      );
    case "ready": {
      const usage = [
        plural(account.searchesToday, texts.searchesToday),
        account.lastSearchAt === null
          ? texts.neverSearched
          : fill(texts.lastSearch, { time: formatRelativeTime(account.lastSearchAt, now) }),
      ].join(" · ");
      return (
        <div className="mt-1 space-y-0.5 text-sm text-fg-muted">
          <p>{usage}</p>
          {!account.windowOpen ? <p>{texts.window.opensOnSearch}</p> : null}
        </div>
      );
    }
  }
}

export function AccountRow({
  account,
  liveSearch,
  now,
  busy,
  onAsk,
}: {
  account: AwardAccount;
  /** False when the account's airline has no live search yet (no sign-in, no searching). */
  liveSearch: boolean;
  now: Date;
  /** True while a request about this account is running. */
  busy: boolean;
  onAsk: (request: AccountRequest) => void;
}) {
  const t = useT();
  const texts = t.adminAccounts;
  const stateText = texts.states[account.state];
  const isBanned = account.state === "banned";
  // Show the browser badge once an airline can sign in and there is a window to
  // speak of — a live one now, or a signed-in account whose window has closed.
  const showWindow = liveSearch && (account.windowOpen || account.state === "ready");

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
          {showWindow ? <WindowBadge account={account} now={now} /> : null}
        </div>
        <StateDetails account={account} liveSearch={liveSearch} now={now} />
        {account.credentialEmail ? (
          <p className="mt-1 text-sm text-fg-muted">
            {fill(texts.credentials.on, { email: account.credentialEmail })}
          </p>
        ) : null}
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
        ) : !liveSearch ? null : account.state === "awaiting_code" ? (
          <Button
            size="sm"
            variant="primary"
            className="min-h-10"
            aria-label={fill(texts.code.enterFor, { label: account.label })}
            disabled={busy}
            onClick={() => onAsk({ kind: "enter_code", account })}
          >
            {texts.code.enter}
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
        {!isBanned ? (
          <Button
            size="sm"
            variant="secondary"
            className="min-h-10"
            aria-label={fill(
              account.credentialEmail ? texts.credentials.editFor : texts.credentials.addFor,
              { label: account.label },
            )}
            disabled={busy || account.state === "signing_in" || account.state === "awaiting_code"}
            onClick={() => onAsk({ kind: "credentials", account })}
          >
            {account.credentialEmail ? texts.credentials.edit : texts.credentials.add}
          </Button>
        ) : null}
        {account.windowOpen && account.state === "ready" ? (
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
          disabled={busy || account.state === "signing_in" || account.state === "awaiting_code"}
          onClick={() => onAsk({ kind: "remove", account })}
          className="not-disabled:hover:border-danger not-disabled:hover:text-danger"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}
