"use client";

/**
 * Admin → Points pricing, as in the design: the "+ New rule" button in the
 * header, the list of rules, and under it the preview calculator beside the
 * change history. A rule opens in the editor drawer when its row is pressed.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import type { PriceRule } from "@/core/types";
import { useAirlines, usePriceRules } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import { HistoryCard } from "./history-card";
import { PreviewCalculator } from "./preview-calculator";
import { PricingSkeleton } from "./pricing-skeleton";
import { RuleEditor } from "./rule-editor";
import { RulesTable } from "./rules-table";

export function PricingScreen() {
  const t = useT();
  const now = useNow();
  // Only shows or hides the controls. The data source checks every change itself.
  const canManage = useCan("pricing.manage");
  const rules = usePriceRules();
  const airlines = useAirlines();

  // Two pieces of state for the editor: the rule stays set while the drawer
  // slides out, so its title and fields do not change during the animation.
  const [editorIsOpen, setEditorIsOpen] = useState(false);
  const [editedRule, setEditedRule] = useState<PriceRule | null>(null);

  // The page stays alive in the background after a navigation: close the editor.
  useResetOnHide(() => setEditorIsOpen(false));

  function openEditor(rule: PriceRule | null) {
    setEditedRule(rule);
    setEditorIsOpen(true);
  }

  const loadFailed = rules.isError || airlines.isError;

  function retry() {
    // Only the list that failed is asked for again.
    if (rules.isError) void rules.refetch();
    if (airlines.isError) void airlines.refetch();
  }

  function renderContent() {
    // Nothing to show yet: the first request is still running, or it failed
    // (then the message above says so).
    if (rules.data === undefined || airlines.data === undefined) {
      return loadFailed ? null : <PricingSkeleton />;
    }

    return (
      <>
        <RulesTable
          rules={rules.data}
          airlines={airlines.data}
          now={now}
          canManage={canManage}
          onEdit={openEditor}
        />

        <div className="flex flex-wrap items-start gap-3.5">
          <PreviewCalculator rules={rules.data} airlines={airlines.data} now={now} />
          <HistoryCard rules={rules.data} airlines={airlines.data} canManage={canManage} />
        </div>

        <RuleEditor
          open={editorIsOpen}
          editedRule={editedRule}
          rules={rules.data}
          airlines={airlines.data}
          onClose={() => setEditorIsOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t.adminPricing.title}
        description={t.adminPricing.description}
        actions={
          canManage ? (
            <Button
              variant="primary"
              disabled={rules.data === undefined || airlines.data === undefined}
              onClick={() => openEditor(null)}
            >
              <span aria-hidden="true">+</span>
              {t.adminPricing.rules.add}
            </Button>
          ) : undefined
        }
      />
      {/*
        The lists are reloaded in the background (after a change, or when the
        tab gets the focus again). When such a reload fails, the lists that
        arrived earlier stay on screen under this message, so an open rule
        editor and what was typed in it are not thrown away.
      */}
      {loadFailed ? <LoadError error={rules.error ?? airlines.error} onRetry={retry} /> : null}
      {renderContent()}
    </>
  );
}
