"use client";

/**
 * Admin → United accounts: the accounts the live search runs with. Admins
 * add an account by name and press "Sign in": its Chrome window opens on the
 * search computer, where a person signs in by hand once. They also see when
 * each window closes, which accounts United banned, and clear a ban after
 * checking the account. The list reloads by itself, quickly while a window
 * waits for someone to sign in.
 */
import { useState } from "react";
import { Banner } from "@/components/ui/banner";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { formatRelativeTime } from "@/core/format";
import type { Id } from "@/core/types";
import {
  useClearAccountBan,
  useCloseAccountWindow,
  useLiveSearchStatus,
  useOpenAccountSignIn,
  useRemoveAwardAccount,
} from "@/data/hooks";
import { CardListSkeleton } from "@/features/admin/dashboard/card-list-skeleton";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { useReportError } from "@/lib/use-report-error";
import { AccountRow, type AccountRequest } from "./account-row";
import { AddAccountForm } from "./add-account-form";

type ConfirmRequest = Extract<AccountRequest, { kind: "clear_ban" | "remove" }>;

const MINUTES_PER_HOUR = 60;

export function AccountsScreen() {
  const t = useT();
  const texts = t.adminAccounts;
  const now = useNow();
  const toast = useToast();
  const reportError = useReportError();
  const status = useLiveSearchStatus();
  const openSignIn = useOpenAccountSignIn();
  const closeWindow = useCloseAccountWindow();
  const clearBan = useClearAccountBan();
  const removeAccount = useRemoveAwardAccount();

  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [working, setWorking] = useState<Id | null>(null);

  function handleAsk(request: AccountRequest) {
    if (request.kind === "sign_in" || request.kind === "close_window") {
      const { account } = request;
      const mutation = request.kind === "sign_in" ? openSignIn : closeWindow;
      const done = request.kind === "sign_in" ? texts.signInOpened : texts.windowClosedDone;
      setWorking(account.id);
      mutation.mutate(account.id, {
        onSuccess: () =>
          toast.show({ title: fill(done, { label: account.label }), tone: "neutral" }),
        onError: reportError,
        onSettled: () => setWorking(null),
      });
      return;
    }
    setConfirm(request);
    setDialogOpen(true);
  }

  function handleConfirm() {
    if (confirm === null) return;
    const { account } = confirm;
    const done = confirm.kind === "remove" ? texts.confirmRemove.done : texts.confirmClear.done;
    const mutation = confirm.kind === "remove" ? removeAccount : clearBan;
    mutation.mutate(account.id, {
      onSuccess: () => {
        toast.show({ title: fill(done, { label: account.label }), tone: "success" });
        setDialogOpen(false);
      },
      onError: reportError,
    });
  }

  function renderBody() {
    if (status.isPending) return <CardListSkeleton rows={2} />;
    if (status.isError) {
      return (
        <div className="p-4">
          <LoadError error={status.error} onRetry={() => status.refetch()} />
        </div>
      );
    }
    if (!status.data.online) {
      return (
        <EmptyState
          title={texts.offline.title}
          description={
            <>
              {texts.offline.body}{" "}
              <code className="rounded-sm bg-sunken px-1.5 py-0.5 font-mono text-fg">
                {texts.offline.command}
              </code>
            </>
          }
        />
      );
    }
    const { accounts, dailyLimit } = status.data.worker;
    if (accounts.length === 0) {
      return <EmptyState title={texts.empty.title} description={texts.empty.body} />;
    }
    return (
      <ul aria-label={texts.list} className="[&>li:first-child]:border-t-0">
        {accounts.map((account) => (
          <AccountRow
            key={account.id}
            account={account}
            dailyLimit={dailyLimit}
            now={now}
            busy={working === account.id}
            onAsk={handleAsk}
          />
        ))}
      </ul>
    );
  }

  const machineBlock = status.data?.online ? status.data.worker.machineBlock : null;
  const confirmTexts = confirm?.kind === "remove" ? texts.confirmRemove : texts.confirmClear;
  const label = confirm?.account.label ?? "";

  return (
    <>
      <PageHeader
        title={texts.title}
        description={fill(texts.description, {
          hours: status.data?.online ? status.data.worker.idleMinutes / MINUTES_PER_HOUR : 2,
        })}
      />

      {machineBlock !== null ? (
        <Banner tone="danger" title={texts.machineBlocked.title}>
          <p>
            {fill(texts.machineBlocked.body, { time: formatRelativeTime(machineBlock.since, now) })}
          </p>
          {machineBlock.detail ? (
            <p className="mt-1">{fill(texts.unitedSaid, { message: machineBlock.detail })}</p>
          ) : null}
        </Banner>
      ) : null}

      {status.data?.online ? <AddAccountForm /> : null}

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {renderBody()}
      </div>

      {confirm !== null ? (
        <ConfirmDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={fill(confirmTexts.title, { label })}
          description={confirmTexts.body}
          confirmLabel={confirmTexts.confirm}
          tone={confirm.kind === "remove" ? "danger" : "default"}
          busy={removeAccount.isPending || clearBan.isPending}
          onConfirm={handleConfirm}
        />
      ) : null}
    </>
  );
}
