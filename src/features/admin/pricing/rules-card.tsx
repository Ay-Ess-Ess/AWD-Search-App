"use client";

/**
 * The "Rules" card: the table of current rules, the "Add rule" button, the
 * question before a rule is removed, and the editor drawer that Add and Edit
 * open.
 */
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { Airline, PriceRule } from "@/core/types";
import { useRemoveRule } from "@/data/hooks";
import { useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import { RuleEditor } from "./rule-editor";
import { RulesTable } from "./rules-table";

export function RulesCard({
  rules,
  airlines,
  now,
  canManage,
}: {
  /** Every version of every rule. */
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  now: Date;
  /** False hides everything that changes a rule. */
  canManage: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  const removeRule = useRemoveRule();

  // Two pieces of state for the editor: the rule stays set while the drawer
  // slides out, so its title and fields do not change during the animation.
  const [editorIsOpen, setEditorIsOpen] = useState(false);
  const [editedRule, setEditedRule] = useState<PriceRule | null>(null);
  const [ruleToRemove, setRuleToRemove] = useState<PriceRule | null>(null);

  // The page stays alive in the background after a navigation: close what was open.
  useResetOnHide(() => {
    setEditorIsOpen(false);
    setRuleToRemove(null);
  });

  function openEditor(rule: PriceRule | null) {
    setEditedRule(rule);
    setEditorIsOpen(true);
  }

  function confirmRemove() {
    if (ruleToRemove === null) return;
    removeRule.mutate(ruleToRemove.lineageId, {
      onSuccess: () => {
        toast.show({ title: t.adminPricing.editor.removed, tone: "success" });
        setRuleToRemove(null);
      },
      onError: (error) => {
        reportError(error);
        setRuleToRemove(null);
      },
    });
  }

  return (
    <Card>
      <CardHeader
        title={t.adminPricing.rules.heading}
        actions={
          canManage ? (
            <Button
              variant="primary"
              iconLeft={<Plus className="size-4" aria-hidden="true" />}
              onClick={() => openEditor(null)}
            >
              {t.adminPricing.rules.add}
            </Button>
          ) : undefined
        }
      />

      <RulesTable
        rules={rules}
        airlines={airlines}
        now={now}
        canManage={canManage}
        onEdit={openEditor}
        onRemove={setRuleToRemove}
      />

      <ConfirmDialog
        open={ruleToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setRuleToRemove(null);
        }}
        title={t.adminPricing.confirmRemove.title}
        description={t.adminPricing.confirmRemove.body}
        confirmLabel={t.adminPricing.confirmRemove.confirm}
        tone="danger"
        busy={removeRule.isPending}
        onConfirm={confirmRemove}
      />

      <RuleEditor
        open={editorIsOpen}
        editedRule={editedRule}
        rules={rules}
        airlines={airlines}
        onClose={() => setEditorIsOpen(false)}
      />
    </Card>
  );
}
