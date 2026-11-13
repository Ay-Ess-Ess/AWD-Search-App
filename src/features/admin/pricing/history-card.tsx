"use client";

/**
 * The "History" card: every change to every pricing rule, and the question
 * that is asked before the latest change to a rule is undone.
 */
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { planUndo, undoWouldRemoveDefaultRule, type UndoPlan } from "@/core/pricing";
import type { Airline, Id, PriceRule } from "@/core/types";
import { useAuditLog, useTeam, useUndoRuleChange } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { useT, type Messages } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { useReportError } from "@/lib/use-report-error";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import { HistoryTable } from "./history-table";
import { buildRuleHistory } from "./rule-history";

const SKELETON_ROWS = 4;

/** The question asked before an undo. What undo does depends on what the latest change was. */
function undoQuestion(t: Messages, plan: UndoPlan | null): string {
  const texts = t.adminPricing.history;
  if (plan === null) return texts.confirmUndoBody;
  if (plan.kind === "remove") return texts.confirmUndoBodyRemove;
  return plan.ruleWasRemoved ? texts.confirmUndoBodyRestore : texts.confirmUndoBody;
}

/** Grey bars shaped like the rows of the table, shown while the names are loading. */
function HistorySkeleton() {
  const t = useT();

  return (
    <div className="space-y-3 border-t border-border pt-3">
      {/* The grey bars are hidden from screen readers, so this line tells them about the wait. */}
      <VisuallyHidden role="status">{t.common.states.loading}</VisuallyHidden>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function HistoryCard({
  rules,
  airlines,
  canManage,
}: {
  /** Every version of every rule: the history is built from them. */
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  /** False hides the Undo buttons. */
  canManage: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  // The team list gives the names; the audit log knows who removed a rule.
  const team = useTeam();
  const audit = useAuditLog();
  const undoChange = useUndoRuleChange();
  const now = useNow();

  const [lineageToUndo, setLineageToUndo] = useState<Id | null>(null);
  const planToConfirm = lineageToUndo === null ? null : planUndo(rules, lineageToUndo, now);

  // The page stays alive in the background after a navigation: close the question.
  useResetOnHide(() => setLineageToUndo(null));

  function confirmUndo() {
    if (lineageToUndo === null) return;
    undoChange.mutate(lineageToUndo, {
      onSuccess: () => {
        toast.show({ title: t.adminPricing.history.undone, tone: "success" });
        setLineageToUndo(null);
      },
      onError: (error) => {
        reportError(error);
        setLineageToUndo(null);
      },
    });
  }

  const loadFailed = team.isError || audit.isError;

  function retry() {
    // Only the list that failed is asked for again.
    if (team.isError) void team.refetch();
    if (audit.isError) void audit.refetch();
  }

  function renderContent() {
    // Nothing to show yet: the first request is still running, or it failed
    // (then the message above says so).
    if (team.data === undefined || audit.data === undefined) {
      return loadFailed ? null : <HistorySkeleton />;
    }

    const entries = buildRuleHistory(rules, audit.data);
    if (entries.length === 0) {
      return (
        <p className="border-t border-border py-2.5 text-fg-muted">
          {t.adminPricing.history.empty}
        </p>
      );
    }

    // An airline must keep its default rule, so an undo that would take it
    // away is not offered. The data source refuses it as well.
    const undoBlocked = new Set<Id>();
    for (const entry of entries) {
      if (!entry.isLatestOfRule) continue;
      const plan = planUndo(rules, entry.lineageId, now);
      if (plan !== null && undoWouldRemoveDefaultRule(plan)) undoBlocked.add(entry.lineageId);
    }

    return (
      <HistoryTable
        entries={entries}
        airlines={airlines}
        team={team.data}
        canManage={canManage}
        undoBlocked={undoBlocked}
        onUndo={(entry) => setLineageToUndo(entry.lineageId)}
      />
    );
  }

  return (
    <section className="min-w-0 flex-[1_1_320px] rounded-lg border border-border bg-surface p-4">
      <h2 className="section-title mb-1.5">{t.adminPricing.history.heading}</h2>
      {/* When a later reload fails, the history that arrived earlier stays on screen under this message. */}
      {loadFailed ? <LoadError error={team.error ?? audit.error} onRetry={retry} /> : null}
      {renderContent()}

      <ConfirmDialog
        open={lineageToUndo !== null}
        onOpenChange={(open) => {
          if (!open) setLineageToUndo(null);
        }}
        title={t.adminPricing.history.confirmUndoTitle}
        description={undoQuestion(t, planToConfirm)}
        confirmLabel={t.adminPricing.history.undo}
        busy={undoChange.isPending}
        onConfirm={confirmUndo}
      />
    </section>
  );
}
