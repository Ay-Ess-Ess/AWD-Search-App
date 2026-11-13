"use client";

/**
 * The question asked before a person's role is changed, a password reset
 * link is sent or a person is removed from the team.
 */
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, useT, type Messages } from "@/i18n";

import type { TeamRequest } from "./use-team-actions";

interface ConfirmTexts {
  title: string;
  body: string;
  confirm: string;
  tone: "default" | "danger";
}

/** The wording of the question for each kind of request. */
function confirmTexts(t: Messages, request: TeamRequest): ConfirmTexts {
  const { member } = request;

  if (request.kind === "role") {
    const texts = t.adminTeam.confirmRole;
    return {
      title: fill(texts.title, { name: member.name }),
      body: fill(texts.body, {
        name: member.name,
        from: t.common.roles[member.role],
        to: t.common.roles[request.role],
      }),
      confirm: texts.confirm,
      tone: "default",
    };
  }

  if (request.kind === "reset") {
    const texts = t.adminTeam.confirmReset;
    return {
      title: fill(texts.title, { name: member.name }),
      body: fill(texts.body, { email: member.email }),
      confirm: texts.confirm,
      tone: "default",
    };
  }

  // Removing somebody takes their access away at once, so the button is red.
  const texts = t.adminTeam.confirmRemove;
  return {
    title: fill(texts.title, { name: member.name }),
    body: fill(texts.body, { name: member.name }),
    confirm: texts.confirm,
    tone: "danger",
  };
}

export function TeamConfirmDialog({
  request,
  open,
  busy,
  onOpenChange,
  onConfirm,
}: {
  request: TeamRequest;
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const t = useT();
  const texts = confirmTexts(t, request);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={texts.title}
      description={texts.body}
      confirmLabel={texts.confirm}
      tone={texts.tone}
      busy={busy}
      onConfirm={onConfirm}
    />
  );
}
