"use client";

/**
 * Admin → Team: everybody who can use the tool, with their role and status.
 * Admins add people, reset passwords and remove members; the owner also
 * changes roles.
 */
import { PageHeader } from "@/components/ui/page-header";
import { useTeam } from "@/data/hooks";
import { useCan, useCurrentUser } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";

import { InviteCard } from "./invite-card";
import { StartingPasswordDialog } from "./starting-password-dialog";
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

  function renderTeam() {
    if (team.isPending) return <TeamTableSkeleton />;

    if (team.isError) {
      return (
        <div className="p-4">
          <LoadError error={team.error} onRetry={() => team.refetch()} />
        </div>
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
      <PageHeader title={t.adminTeam.title} description={t.adminTeam.description} />

      {canManageTeam ? <InviteCard mayInviteAdmins={canManageRoles} /> : null}

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {renderTeam()}
      </div>

      {teamActions.request !== null ? (
        <TeamConfirmDialog
          request={teamActions.request}
          open={teamActions.dialogOpen}
          busy={teamActions.busy}
          onOpenChange={teamActions.setDialogOpen}
          onConfirm={teamActions.confirm}
        />
      ) : null}

      <StartingPasswordDialog revealed={teamActions.revealed} onClose={teamActions.closeRevealed} />
    </>
  );
}
