"use client";

/**
 * The rule editor: a drawer with the form for a new rule or for editing an
 * existing one. This file owns the saving; the fields live in
 * `rule-editor-form.tsx`.
 */
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";
import { needsSecondConfirmation } from "@/core/pricing";
import type { Airline, PriceRule, PriceRuleDraft } from "@/core/types";
import { useCreateRule, useRemoveRule, useReviseRule } from "@/data/hooks";
import { useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import { LargeChangeConfirmation } from "./large-change-confirmation";
import { RuleEditorForm } from "./rule-editor-form";

export function RuleEditor({
  open,
  editedRule,
  rules,
  airlines,
  onClose,
}: {
  open: boolean;
  /** The rule to edit, or null to add a new rule. */
  editedRule: PriceRule | null;
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  const createRule = useCreateRule();
  const reviseRule = useReviseRule();
  const removeRule = useRemoveRule();
  const [removeIsOpen, setRemoveIsOpen] = useState(false);
  // Links the "Save rule" button in the drawer's footer to the form in its body.
  const formId = useId();

  // A big rate change waits here until the person confirms it. The draft is
  // kept after the question closes so its text does not vanish mid-animation.
  const [draftToConfirm, setDraftToConfirm] = useState<PriceRuleDraft | null>(null);
  const [confirmIsOpen, setConfirmIsOpen] = useState(false);

  const isSaving = createRule.isPending || reviseRule.isPending || removeRule.isPending;
  // The default rule cannot be removed: every airline needs one.
  const canRemove = editedRule !== null && editedRule.match.type !== "default";

  function close() {
    setConfirmIsOpen(false);
    setRemoveIsOpen(false);
    onClose();
  }

  // The page stays alive in the background after a navigation: do not leave a question open.
  useResetOnHide(() => {
    setConfirmIsOpen(false);
    setRemoveIsOpen(false);
  });

  function confirmRemove() {
    if (editedRule === null) return;
    removeRule.mutate(editedRule.lineageId, {
      onSuccess: () => {
        toast.show({ title: t.adminPricing.editor.removed, tone: "success" });
        close();
      },
      onError: (error) => {
        reportError(error);
        setRemoveIsOpen(false);
      },
    });
  }

  function handleSaved() {
    toast.show({ title: t.adminPricing.editor.saved, tone: "success" });
    close();
  }

  function handleSaveFailed(error: unknown) {
    reportError(error);
    // Back to the form, where the values can be corrected and saved again.
    setConfirmIsOpen(false);
  }

  function save(draft: PriceRuleDraft) {
    const callbacks = { onSuccess: handleSaved, onError: handleSaveFailed };
    if (editedRule === null) {
      createRule.mutate(draft, callbacks);
    } else {
      reviseRule.mutate({ lineageId: editedRule.lineageId, draft }, callbacks);
    }
  }

  function handleValidDraft(draft: PriceRuleDraft) {
    // Pressing Enter in a field submits the form too, even while the button is busy.
    if (isSaving) return;

    if (editedRule !== null && needsSecondConfirmation(editedRule.ratePerMile, draft.ratePerMile)) {
      setDraftToConfirm(draft);
      setConfirmIsOpen(true);
      return;
    }
    save(draft);
  }

  function confirmLargeChange() {
    if (draftToConfirm !== null && !isSaving) save(draftToConfirm);
  }

  function handleDrawerOpenChange(nextOpen: boolean) {
    // While the rule is being saved the drawer stays, so the result is not missed.
    if (!nextOpen && !isSaving) close();
  }

  return (
    <Drawer
      open={open}
      onOpenChange={handleDrawerOpenChange}
      title={editedRule === null ? t.adminPricing.editor.addTitle : t.adminPricing.editor.editTitle}
      footer={
        <>
          {canRemove ? (
            <Button
              variant="quiet-danger"
              className="mr-auto"
              disabled={isSaving}
              onClick={() => setRemoveIsOpen(true)}
            >
              {t.adminPricing.editor.remove}
            </Button>
          ) : null}
          <Button onClick={close} disabled={isSaving}>
            {t.common.actions.cancel}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={isSaving}>
            {t.adminPricing.editor.save}
          </Button>
        </>
      }
    >
      <RuleEditorForm
        // A new key gives a fresh form when the drawer switches to another rule.
        key={editedRule === null ? "new-rule" : editedRule.id}
        formId={formId}
        editedRule={editedRule}
        rules={rules}
        airlines={airlines}
        onValidDraft={handleValidDraft}
      />

      {/* Inside the drawer on purpose: a dialog opened from within another one must be
          its child, so that Escape and the focus trap belong to the question on top. */}
      {canRemove ? (
        <ConfirmDialog
          open={open && removeIsOpen}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setRemoveIsOpen(false);
          }}
          title={t.adminPricing.confirmRemove.title}
          description={t.adminPricing.confirmRemove.body}
          confirmLabel={t.adminPricing.confirmRemove.confirm}
          tone="danger"
          busy={removeRule.isPending}
          onConfirm={confirmRemove}
        />
      ) : null}

      {editedRule !== null && draftToConfirm !== null ? (
        <LargeChangeConfirmation
          open={open && confirmIsOpen}
          oldRate={editedRule.ratePerMile}
          newRate={draftToConfirm.ratePerMile}
          busy={isSaving}
          onConfirm={confirmLargeChange}
          onCancel={() => setConfirmIsOpen(false)}
        />
      ) : null}
    </Drawer>
  );
}
