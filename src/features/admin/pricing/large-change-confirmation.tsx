"use client";

/**
 * The second "are you sure?" before a big rate change is saved. A typing
 * mistake in a rate (0.18 instead of 0.018) would change every cash price
 * that uses the rule at once, so the old and the new rate are spelled out.
 */
import { ConfirmDialog } from "@/components/ui/dialog";
import { useT } from "@/i18n";
import { largeChangeBody } from "./large-change";

export function LargeChangeConfirmation({
  open,
  oldRate,
  newRate,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  oldRate: number;
  newRate: number;
  /** True while the rule is being saved. */
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) onCancel();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t.adminPricing.confirmLargeChange.title}
      description={largeChangeBody(t, oldRate, newRate)}
      confirmLabel={t.adminPricing.confirmLargeChange.confirm}
      busy={busy}
      onConfirm={onConfirm}
    />
  );
}
