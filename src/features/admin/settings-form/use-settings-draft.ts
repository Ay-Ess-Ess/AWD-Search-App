"use client";

/**
 * The behaviour of the settings form (Admin → Extension): a local draft on
 * top of the loaded settings, the field checks, Save and Discard.
 *
 * The draft only stores what the person changed. Every other value is read
 * straight from the loaded settings, so the form follows the server whenever
 * the settings are reloaded, and no effect is needed to keep the two in step.
 */
import { useState } from "react";

import { useToast } from "@/components/ui/toast";
import type { Settings } from "@/core/types";
import { useUpdateSettings } from "@/data/hooks";
import { useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

import { changedFields, checkSettingsChanges, hasChanges } from "./settings-draft";

/**
 * @param loaded        The settings as they are stored right now.
 * @param savedMessage  The toast text of this page, shown after a save.
 */
export function useSettingsDraft(loaded: Settings, savedMessage: string) {
  const t = useT();
  const toast = useToast();
  const reportError = useReportError();
  const updateSettings = useUpdateSettings();

  // Only the fields the person changed, never a full copy of the settings.
  const [edits, setEdits] = useState<Partial<Settings>>({});

  // What the form shows: the loaded settings with the person's edits on top.
  const values: Settings = { ...loaded, ...edits };

  // Worked out again on every render, because a reload can turn an edit into
  // "no change" (somebody else saved the same value).
  const changes = changedFields(loaded, edits);
  const unsaved = hasChanges(changes);
  const problems = checkSettingsChanges(changes);
  const valid = Object.keys(problems).length === 0;
  const saving = updateSettings.isPending;

  function setValue<Field extends keyof Settings>(field: Field, value: Settings[Field]) {
    // Running the new draft through `changedFields` drops a field that was
    // typed back to its stored value. Left in the draft, it would look like
    // an unsaved change of this person once somebody else changes that field.
    setEdits((current) => changedFields(loaded, { ...current, [field]: value }));
  }

  /** The sentence to show under a field, or undefined when the field is fine. */
  function errorFor(field: keyof Settings): string | undefined {
    const messageKey = problems[field];
    if (messageKey === undefined) return undefined;
    return t.common.validation[messageKey];
  }

  function save() {
    // The Save button is disabled in these cases, but pressing Enter in a
    // field submits the form as well.
    if (!unsaved || !valid || saving) return;

    updateSettings.mutate(changes, {
      onSuccess: (saved) => {
        // Usually this empties the draft. Anything typed while the request
        // was on its way differs from what was saved and stays as an edit.
        setEdits((current) => changedFields(saved, current));
        toast.show({ title: savedMessage, tone: "success" });
      },
      onError: reportError,
    });
  }

  function discard() {
    setEdits({});
  }

  return {
    values,
    setValue,
    errorFor,
    /** True while at least one field differs from the stored settings. */
    hasChanges: unsaved,
    /** True when there is something to save and every changed value is valid. */
    canSave: unsaved && valid && !saving,
    saving,
    save,
    discard,
  };
}

export type SettingsDraft = ReturnType<typeof useSettingsDraft>;
