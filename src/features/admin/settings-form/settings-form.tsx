"use client";

/**
 * The frame of a settings form: the <form> element around the fields, and
 * the row with "Save changes", "Discard changes" and the unsaved note.
 * Used by Admin → Extension.
 */
import type { FormEvent, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";

import type { SettingsDraft } from "./use-settings-draft";

export function SettingsForm({ draft, children }: { draft: SettingsDraft; children: ReactNode }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would reload the page.
    event.preventDefault();
    draft.save();
  }

  return (
    // noValidate: the form shows its own messages under each field, so the
    // browser's pop-up bubbles (for the link and the number) stay off.
    <form noValidate onSubmit={handleSubmit} className="grid gap-3.5">
      {children}
    </form>
  );
}

/** Must be rendered inside <SettingsForm>: "Save changes" is its submit button. */
export function SettingsFormActions({ draft }: { draft: SettingsDraft }) {
  const t = useT();

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button type="submit" variant="primary" loading={draft.saving} disabled={!draft.canSave}>
        {t.common.actions.saveChanges}
      </Button>
      <Button disabled={!draft.hasChanges || draft.saving} onClick={draft.discard}>
        {t.common.actions.discard}
      </Button>
      {/* Always on the page, so screen readers announce the note when it appears. */}
      <p role="status" className="text-sm text-fg-muted">
        {draft.hasChanges ? t.common.states.unsavedChanges : null}
      </p>
    </div>
  );
}
