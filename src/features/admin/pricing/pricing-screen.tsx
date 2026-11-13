"use client";

/**
 * Admin → Points pricing: what one mile is worth in cash, per airline.
 *
 * This file loads the rules and the airlines and lays out the three cards.
 * Each card lives in its own file: the rules table (with the editor), the
 * preview calculator and the history.
 */
import { PageHeader } from "@/components/ui/page-header";
import { usePriceRules, useAirlines } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { HistoryCard } from "./history-card";
import { PreviewCalculator } from "./preview-calculator";
import { PricingSkeleton } from "./pricing-skeleton";
import { RulesCard } from "./rules-card";

export function PricingScreen() {
  const t = useT();
  const now = useNow();
  // Only shows or hides the controls. The data source checks every change itself.
  const canManage = useCan("pricing.manage");
  const rules = usePriceRules();
  const airlines = useAirlines();

  const loadFailed = rules.isError || airlines.isError;

  function retry() {
    // Only the list that failed is asked for again.
    if (rules.isError) void rules.refetch();
    if (airlines.isError) void airlines.refetch();
  }

  function renderCards() {
    // Nothing to show yet: the first request is still running, or it failed
    // (then the message above the cards says so).
    if (rules.data === undefined || airlines.data === undefined) {
      return loadFailed ? null : <PricingSkeleton />;
    }

    return (
      <>
        <RulesCard rules={rules.data} airlines={airlines.data} now={now} canManage={canManage} />
        <PreviewCalculator rules={rules.data} airlines={airlines.data} now={now} />
        <HistoryCard rules={rules.data} airlines={airlines.data} canManage={canManage} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.adminPricing.title} description={t.adminPricing.description} />
      {/*
        The lists are reloaded in the background (after a change, or when the
        tab gets the focus again). When such a reload fails, the lists that
        arrived earlier stay on screen under this message, so an open rule
        editor and what was typed in it are not thrown away.
      */}
      {loadFailed ? <LoadError error={rules.error ?? airlines.error} onRetry={retry} /> : null}
      {renderCards()}
    </>
  );
}
