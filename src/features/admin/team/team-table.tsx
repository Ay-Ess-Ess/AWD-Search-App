"use client";

/** The table on the Team page: one row per person. */
import { Table, TBody, Th, THead, Tr } from "@/components/ui/table";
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
  const columns = t.adminTeam.columns;

  return (
    // The minimum width keeps the columns readable on a phone: the table then
    // scrolls sideways inside its own box instead of squeezing the text.
    <Table caption={t.adminTeam.title} className="min-w-220">
      <THead>
        <Tr>
          <Th>{columns.name}</Th>
          <Th>{columns.email}</Th>
          <Th>{columns.role}</Th>
          <Th>{columns.status}</Th>
          <Th>{columns.joined}</Th>
          {showActions ? <Th align="right">{columns.actions}</Th> : null}
        </Tr>
      </THead>
      <TBody>
        {team.map((member) => (
          <TeamRow
            key={member.id}
            member={member}
            viewer={viewer}
            showActions={showActions}
            onAsk={onAsk}
          />
        ))}
      </TBody>
    </Table>
  );
}
