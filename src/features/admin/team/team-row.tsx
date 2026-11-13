"use client";

/**
 * One person in the table on the Team page: who they are, their role and
 * status, and the buttons to reset their password or remove them.
 */
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { Td, Tr } from "@/components/ui/table";
import { formatFlightDate } from "@/core/format";
import { ROLES, type User, type UserStatus } from "@/core/types";
import { fill, useT } from "@/i18n";

import {
  canChangeRoleOf,
  whyCannotRemove,
  whyCannotResetPassword,
  type TeamViewer,
} from "./team-rules";
import type { TeamRequest } from "./use-team-actions";

// The word in the badge says what the status is; the colour is only an extra hint.
const STATUS_TONES: Record<UserStatus, BadgeTone> = {
  active: "success",
  invited: "warning",
};

export function TeamRow({
  member,
  viewer,
  showActions,
  onAsk,
}: {
  member: User;
  viewer: TeamViewer;
  /** False for people who may not manage the team: they get no Actions column. */
  showActions: boolean;
  /** Called with what the person asked for. It must ask for confirmation first. */
  onAsk: (request: TeamRequest) => void;
}) {
  const t = useT();
  const isViewer = member.id === viewer.id;

  const resetBlock = whyCannotResetPassword(viewer, member);
  const removeBlock = whyCannotRemove(viewer, member);

  const roleOptions: SelectOption[] = ROLES.map((role) => ({
    value: role,
    label: t.common.roles[role],
  }));

  function handleRolePicked(value: string) {
    // The select hands back plain text; this finds the role it stands for.
    const pickedRole = ROLES.find((role) => role === value);
    if (pickedRole === undefined || pickedRole === member.role) return;
    // The select keeps showing the current role until the change is confirmed and saved.
    onAsk({ kind: "role", member, role: pickedRole });
  }

  return (
    <Tr>
      <Td>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-fg">{member.name}</span>
          {isViewer ? <Badge tone="accent">{t.adminTeam.you}</Badge> : null}
        </div>
      </Td>

      <Td className="text-fg-muted">{member.email}</Td>

      <Td>
        {canChangeRoleOf(viewer, member) ? (
          <Select
            className="w-32"
            controlSize="sm"
            aria-label={fill(t.adminTeam.roleFor, { name: member.name })}
            value={member.role}
            onValueChange={handleRolePicked}
            options={roleOptions}
          />
        ) : (
          <Badge>{t.common.roles[member.role]}</Badge>
        )}
      </Td>

      <Td>
        <Badge tone={STATUS_TONES[member.status]}>{t.common.userStatus[member.status]}</Badge>
      </Td>

      <Td className="whitespace-nowrap tabular-nums">{formatFlightDate(member.createdAt)}</Td>

      {showActions ? (
        <Td align="right">
          <div className="flex justify-end gap-2">
            {/*
              A switched-off button says why in its title. The aria-label adds
              the person's name, so the buttons of different rows do not all
              sound the same to a screen reader.
            */}
            <Button
              size="sm"
              aria-label={fill(t.adminTeam.resetPasswordFor, { name: member.name })}
              disabled={resetBlock !== null}
              title={resetBlock !== null ? t.adminTeam.reasons[resetBlock] : undefined}
              onClick={() => onAsk({ kind: "reset", member })}
            >
              {t.adminTeam.resetPassword}
            </Button>
            <Button
              size="sm"
              variant="danger"
              aria-label={fill(t.adminTeam.removeFor, { name: member.name })}
              disabled={removeBlock !== null}
              title={removeBlock !== null ? t.adminTeam.reasons[removeBlock] : undefined}
              onClick={() => onAsk({ kind: "remove", member })}
            >
              {t.adminTeam.remove}
            </Button>
          </div>
        </Td>
      ) : null}
    </Tr>
  );
}
