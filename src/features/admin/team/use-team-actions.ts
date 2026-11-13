"use client";

/**
 * The three changes an admin can make to a person on the Team page: a new
 * role, a password reset and removal from the team.
 *
 * A click in the table never changes anything at once. It only records a
 * request; the confirmation dialog shows it, and `confirm` sends it to the
 * data source.
 */
import { useState } from "react";

import { useToast } from "@/components/ui/toast";
import type { Role, User } from "@/core/types";
import { useRemoveUser, useResetPassword, useSetUserRole } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import type { RevealedPassword } from "./starting-password-dialog";

/** What the admin asked for, waiting for a yes or no. */
export type TeamRequest =
  | { kind: "role"; member: User; role: Role }
  | { kind: "reset"; member: User }
  | { kind: "remove"; member: User };

export function useTeamActions() {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  const setUserRole = useSetUserRole();
  const resetPassword = useResetPassword();
  const removeUser = useRemoveUser();

  // The request stays in place after the dialog closes, so its texts do not
  // vanish while the dialog fades out. `dialogOpen` alone decides visibility.
  const [request, setRequest] = useState<TeamRequest | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  // A new starting password to show the admin once, after a reset.
  const [revealed, setRevealed] = useState<RevealedPassword | null>(null);

  // The page stays alive in the background after a navigation. Without this
  // the question would still be open when the admin comes back.
  useResetOnHide(() => {
    setDialogOpen(false);
    setRevealed(null);
  });

  function ask(nextRequest: TeamRequest) {
    setRequest(nextRequest);
    setDialogOpen(true);
  }

  /** Closes the question and confirms the change in a toast. */
  function finish(message: string) {
    setDialogOpen(false);
    toast.show({ title: message, tone: "success" });
  }

  // After a failure the dialog stays open (only `onSuccess` closes it), so
  // the admin can try again or cancel.
  function confirm() {
    if (request === null) return;
    const { member } = request;

    if (request.kind === "role") {
      const { role } = request;
      setUserRole.mutate(
        { userId: member.id, role },
        {
          onSuccess: () =>
            finish(
              fill(t.adminTeam.confirmRole.done, { name: member.name, role: t.common.roles[role] }),
            ),
          onError: reportError,
        },
      );
      return;
    }

    if (request.kind === "reset") {
      resetPassword.mutate(member.id, {
        onSuccess: ({ startingPassword }) => {
          finish(fill(t.adminTeam.confirmReset.done, { name: member.name }));
          // On demo data there is no password to hand over.
          if (startingPassword !== null) {
            setRevealed({ name: member.name, email: member.email, password: startingPassword });
          }
        },
        onError: reportError,
      });
      return;
    }

    removeUser.mutate(member.id, {
      onSuccess: () => finish(fill(t.adminTeam.confirmRemove.done, { name: member.name })),
      onError: reportError,
    });
  }

  return {
    request,
    dialogOpen,
    setDialogOpen,
    /** True while a confirmed change is being saved. */
    busy: setUserRole.isPending || resetPassword.isPending || removeUser.isPending,
    ask,
    confirm,
    /** The starting password to show after a reset, or null. */
    revealed,
    closeRevealed: () => setRevealed(null),
  };
}
