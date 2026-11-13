"use client";

/** The list on the Team page: one row per person, in a white card. */
import type { User } from "@/core/types";
import { useT } from "@/i18n";

import type { TeamViewer } from "./team-rules";
import { TeamRow } from "./team-row";
import type { TeamRequest } from "./use-team-actions";

export function TeamTable({
  team,
  viewer,
  showActions,
  onAsk,
}: {
  team: readonly User[];
  viewer: TeamViewer;
  showActions: boolean;
  onAsk: (request: TeamRequest) => void;
}) {
  const t = useT();

  return (
    <ul aria-label={t.adminTeam.title}>
      {team.map((member) => (
        <TeamRow
          key={member.id}
          member={member}
          viewer={viewer}
          showActions={showActions}
          onAsk={onAsk}
        />
      ))}
    </ul>
  );
}
