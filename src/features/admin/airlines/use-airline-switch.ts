"use client";

/**
 * The "switch an airline on or off" flow of the Airlines page.
 *
 * A click on a switch never changes the airline at once, because the change
 * reaches the whole team. The click only records a request; the confirmation
 * dialog shows it, and `confirm` sends it to the data source.
 */
import { useState } from "react";

import { useToast } from "@/components/ui/toast";
import type { Airline } from "@/core/types";
import { useSetAirlineEnabled } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { useResetOnHide } from "@/lib/use-reset-on-hide";

/** What the admin asked for: put this airline into this state. */
export interface SwitchRequest {
  airline: Airline;
  enabled: boolean;
}

export function useAirlineSwitch() {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  const setAirlineEnabled = useSetAirlineEnabled();

  // The request stays in place after the dialog closes, so its texts do not
  // vanish while the dialog fades out. `dialogOpen` alone decides visibility.
  const [request, setRequest] = useState<SwitchRequest | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // The page stays alive in the background after a navigation. Without this
  // the question would still be open when the admin comes back.
  useResetOnHide(() => setDialogOpen(false));

  function ask(airline: Airline, enabled: boolean) {
    setRequest({ airline, enabled });
    setDialogOpen(true);
  }

  function confirm() {
    if (request === null) return;
    const { airline, enabled } = request;

    setAirlineEnabled.mutate(
      { airlineId: airline.id, enabled },
      {
        onSuccess: () => {
          setDialogOpen(false);
          const message = enabled ? t.adminAirlines.switchedOn : t.adminAirlines.switchedOff;
          toast.show({ title: fill(message, { airline: airline.name }), tone: "success" });
        },
        // The dialog stays open after a failure, so the admin can try again or cancel.
        onError: reportError,
      },
    );
  }

  return {
    request,
    dialogOpen,
    setDialogOpen,
    /** True while a confirmed change is being saved. */
    busy: setAirlineEnabled.isPending,
    ask,
    confirm,
  };
}
