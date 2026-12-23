"use client";

/**
 * Admin → United accounts: the accounts the live search runs with. Admins add
 * an account with its United email and password in a pop-up; the worker signs
 * it in and asks here for any one-time code United sends. They also see when
 * each window closes, which accounts United banned, and clear a ban after
 * checking the account. The list reloads by itself, quickly while an account is
 * signing in or waiting for a code.
 */
import { Plus } from "lucide-react";
import { useState } from "react";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { hasLiveSearch, type AwardAccount } from "@/core/award-search";
import { formatRelativeTime } from "@/core/format";
import type { Id } from "@/core/types";
import {
  useAirlines,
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
import { AddAccountDialog } from "./add-account-dialog";
import { ConcurrencySetting } from "./concurrency-setting";
import { CredentialsDialog } from "./credentials-dialog";
import { IdleSetting } from "./idle-setting";
import { PerAccountSetting } from "./per-account-setting";

type ConfirmRequest = Extract<AccountRequest, { kind: "clear_ban" | "remove" }>;

export function AccountsScreen() {
  const t = useT();
  const texts = t.adminAccounts;
  const now = useNow();
  const toast = useToast();
  const reportError = useReportError();
  const status = useLiveSearchStatus();
  const airlines = useAirlines();
  const openSignIn = useOpenAccountSignIn();
  const closeWindow = useCloseAccountWindow();
  const clearBan = useClearAccountBan();
  const removeAccount = useRemoveAwardAccount();

  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [credentialsFor, setCredentialsFor] = useState<AwardAccount | null>(null);
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [codeFor, setCodeFor] = useState<AwardAccount | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [working, setWorking] = useState<Id | null>(null);

  function handleAsk(request: AccountRequest) {
    if (request.kind === "credentials") {
      setCredentialsFor(request.account);
      setCredentialsOpen(true);
      return;
    }
    if (request.kind === "enter_code") {
      setCodeFor(request.account);
      setCodeOpen(true);
      return;
    }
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
    const { accounts } = status.data.worker;
    if (accounts.length === 0) {
      return <EmptyState title={texts.empty.title} description={texts.empty.body} />;
    }

    // Group by airline, keeping the order the accounts came in.
    const groups: { code: string; accounts: AwardAccount[] }[] = [];
    for (const account of accounts) {
      const group = groups.find((entry) => entry.code === account.airlineCode);
      if (group) group.accounts.push(account);
      else groups.push({ code: account.airlineCode, accounts: [account] });
    }

    return (
      <div className="divide-y divide-border">
        {groups.map((group) => {
          const live = hasLiveSearch(group.code);
          const name = airlineNameOf(group.code);
          return (
            <section key={group.code} aria-label={fill(texts.airlineGroup, { airline: name })}>
              <div className="flex flex-wrap items-baseline gap-x-2 bg-sunken px-4 py-2">
                <h2 className="text-sm font-extrabold">{name}</h2>
                {!live ? (
                  <p className="text-xs text-fg-muted">
                    {fill(texts.noLiveSearch, { airline: name })}
                  </p>
                ) : null}
              </div>
              <ul aria-label={texts.list} className="[&>li:first-child]:border-t-0">
                {group.accounts.map((account) => (
                  <AccountRow
                    key={account.id}
                    account={account}
                    liveSearch={live}
                    now={now}
                    busy={working === account.id}
                    onAsk={handleAsk}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    );
  }

  function airlineNameOf(code: string): string {
    return (airlines.data ?? []).find((airline) => airline.code === code)?.name ?? code;
  }

  const machineBlock = status.data?.online ? status.data.worker.machineBlock : null;
  const confirmTexts = confirm?.kind === "remove" ? texts.confirmRemove : texts.confirmClear;
  const label = confirm?.account.label ?? "";

  return (
    <>
      <PageHeader title={texts.title} description={texts.description} />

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

      {status.data?.online ? (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <IdleSetting idleMinutes={status.data.worker.idleMinutes} />
            <ConcurrencySetting
              maxConcurrentSearches={status.data.worker.maxConcurrentSearches}
            />
            <PerAccountSetting
              maxSearchesPerAccount={status.data.worker.maxSearchesPerAccount}
            />
          </div>
          <Button variant="primary" className="ml-auto min-h-11" onClick={() => setAddOpen(true)}>
            <Plus className="size-[18px]" aria-hidden="true" />
            {texts.form.add}
          </Button>
        </div>
      ) : null}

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

      <AddAccountDialog open={addOpen} onOpenChange={setAddOpen} />

      {credentialsFor !== null ? (
        <CredentialsDialog
          account={credentialsFor}
          open={credentialsOpen}
          onOpenChange={setCredentialsOpen}
        />
      ) : null}

      {codeFor !== null ? (
        <AddAccountDialog open={codeOpen} onOpenChange={setCodeOpen} existingAccount={codeFor} />
      ) : null}
    </>
  );
}
