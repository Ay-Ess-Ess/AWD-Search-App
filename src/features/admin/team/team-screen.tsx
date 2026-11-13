"use client";

/**
 * Admin → Team: everybody who can use the tool, with their role and status.
 * Admins invite people, send password reset links and remove members; the
 * owner also changes roles.
 */
import { UserPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useTeam } from "@/data/hooks";
import { useCan, useCurrentUser } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { useResetOnHide } from "@/lib/use-reset-on-hide";

import { InviteDialog } from "./invite-dialog";
import { TeamConfirmDialog } from "./team-confirm-dialog";
import type { TeamViewer } from "./team-rules";
import { TeamTable } from "./team-table";
import { TeamTableSkeleton } from "./team-table-skeleton";
import { useTeamActions } from "./use-team-actions";

export function TeamScreen() {
  const t = useT();
  const team = useTeam();
  const currentUser = useCurrentUser();
  const canManageTeam = useCan("team.manage");
  const canManageRoles = useCan("team.manage_roles");
  const teamActions = useTeamActions();

  const viewer: TeamViewer = { id: currentUser.id, mayManageRoles: canManageRoles };

  const [inviteOpen, setInviteOpen] = useState(false);
  // Counts how often the invite window was opened. It is the `key` of the
  // window, so every opening starts with a fresh, empty form.
  const [inviteRound, setInviteRound] = useState(0);

  // The page stays alive in the background after a navigation. Without this
  // the invite window would still be open when the admin comes back.
  useResetOnHide(() => setInviteOpen(false));

  function openInvite() {
    setInviteRound((round) => round + 1);
    setInviteOpen(true);
  }

  function renderTeam() {
    if (team.isPending) return <TeamTableSkeleton />;

    if (team.isError) {
      return (
        <CardBody>
          <LoadError error={team.error} onRetry={() => team.refetch()} />
        </CardBody>
      );
    }

    return (
      <TeamTable
        team={team.data}
        viewer={viewer}
        showActions={canManageTeam}
        onAsk={teamActions.ask}
      />
    );
  }

  return (
    <>
      <PageHeader
        title={t.adminTeam.title}
        description={t.adminTeam.description}
        actions={
          canManageTeam ? (
            <Button
              variant="primary"
              iconLeft={<UserPlus className="size-4" aria-hidden="true" />}
              onClick={openInvite}
            >
              {t.adminTeam.invite}
            </Button>
          ) : undefined
        }
      />

      {/*
        The small padding keeps the grey header row of the table clear of the
        card's rounded corners, and leaves room for the focus outline of the
        table's scroll box.
      */}
      <Card className="p-1">{renderTeam()}</Card>

      {canManageTeam ? (
        <InviteDialog
          key={inviteRound}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
          mayInviteAdmins={canManageRoles}
        />
      ) : null}

      {teamActions.request !== null ? (
        <TeamConfirmDialog
          request={teamActions.request}
          open={teamActions.dialogOpen}
          busy={teamActions.busy}
          onOpenChange={teamActions.setDialogOpen}
          onConfirm={teamActions.confirm}
        />
      ) : null}
    </>
  );
}
