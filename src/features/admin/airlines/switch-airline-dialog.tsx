"use client";

/**
 * The question asked before an airline is switched on or off.
 * Switching off hides the airline from the whole team, so that version of the
 * dialog uses the red "danger" button.
 */
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, useT } from "@/i18n";

import type { SwitchRequest } from "./use-airline-switch";

export function SwitchAirlineDialog({
  request,
  open,
  busy,
  onOpenChange,
  onConfirm,
}: {
  request: SwitchRequest;
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const t = useT();
  const texts = request.enabled ? t.adminAirlines.confirmOn : t.adminAirlines.confirmOff;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={fill(texts.title, { airline: request.airline.name })}
      description={texts.body}
      confirmLabel={texts.confirm}
      tone={request.enabled ? "default" : "danger"}
      busy={busy}
      onConfirm={onConfirm}
    />
  );
}
