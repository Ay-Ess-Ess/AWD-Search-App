"use client";

/**
 * One person on the Team page, as in the design: initials in a round
 * avatar, name and email, the status in colour, the role chips (or "Owner"),
 * "Reset password" and the × button that removes them.
 */
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { IconButton } from "@/components/ui/icon-button";
import type { Role, User } from "@/core/types";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";

import {
  canChangeRoleOf,
  whyCannotRemove,
  whyCannotResetPassword,
  type TeamViewer,
} from "./team-rules";
import type { TeamRequest } from "./use-team-actions";

/** The roles that can be given on this page. Ownership is never handed out here. */
const GIVEABLE_ROLES: readonly Role[] = ["admin", "member"];

/** "Sam Rivera" becomes "SR". */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.charAt(0) ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.charAt(0) ?? "") : "";
  return (first + last).toUpperCase();
}

export function TeamRow({
  member,
  viewer,
  showActions,
  onAsk,
}: {
  member: User;
  viewer: TeamViewer;
  /** False for people who may not manage the team: they get no buttons. */
  showActions: boolean;
  /** Called with what the person asked for. It must ask for confirmation first. */
  onAsk: (request: TeamRequest) => void;
}) {
  const t = useT();
  const isViewer = member.id === viewer.id;

  const resetBlock = whyCannotResetPassword(viewer, member);
  const removeBlock = whyCannotRemove(viewer, member);

  function handleRolePicked(value: string) {
    const pickedRole = GIVEABLE_ROLES.find((role) => role === value);
    if (pickedRole === undefined || pickedRole === member.role) return;
    // The chips keep showing the current role until the change is confirmed and saved.
    onAsk({ kind: "role", member, role: pickedRole });
  }

  return (
    <li className="-mt-px flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-border px-4 py-3">
      <div className="flex min-w-0 flex-[2_1_240px] items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken font-mono text-[13px] font-bold"
        >
          {initials(member.name)}
        </span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2 font-extrabold">
            {member.name}
            {isViewer ? <Badge tone="accent">{t.adminTeam.you}</Badge> : null}
          </span>
          <span className="block truncate text-sm text-fg-muted">{member.email}</span>
        </span>
      </div>

      <span
        className={cn(
          "flex-[0_0_76px] text-sm font-bold",
          member.status === "active" ? "text-success" : "text-warning",
        )}
      >
        {t.common.userStatus[member.status]}
      </span>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        {member.role === "owner" ? (
          <span className="rounded-full border border-fg px-3.5 py-1.5 text-sm font-bold">
            {t.common.roles.owner}
          </span>
        ) : canChangeRoleOf(viewer, member) ? (
          <ChipGroup
            label={fill(t.adminTeam.roleFor, { name: member.name })}
            value={member.role}
            onValueChange={handleRolePicked}
            options={GIVEABLE_ROLES.map((role) => ({ value: role, label: t.common.roles[role] }))}
          />
        ) : (
          <span className="rounded-full border border-border px-3.5 py-1.5 text-sm font-semibold">
            {t.common.roles[member.role]}
          </span>
        )}

        {showActions ? (
          <>
            {/*
              A switched-off button says why in its title. The aria-label adds
              the person's name, so the buttons of different rows do not all
              sound the same to a screen reader.
            */}
            <Button
              size="sm"
              className="min-h-10"
              aria-label={fill(t.adminTeam.resetPasswordFor, { name: member.name })}
              disabled={resetBlock !== null}
              title={resetBlock !== null ? t.adminTeam.reasons[resetBlock] : undefined}
              onClick={() => onAsk({ kind: "reset", member })}
            >
              {t.adminTeam.resetPassword}
            </Button>
            <IconButton
              variant="secondary"
              label={fill(t.adminTeam.removeFor, { name: member.name })}
              disabled={removeBlock !== null}
              title={removeBlock !== null ? t.adminTeam.reasons[removeBlock] : undefined}
              onClick={() => onAsk({ kind: "remove", member })}
              className="not-disabled:hover:border-danger not-disabled:hover:text-danger"
            >
              <X className="size-[18px]" aria-hidden="true" />
            </IconButton>
          </>
        ) : null}
      </div>
    </li>
  );
}
