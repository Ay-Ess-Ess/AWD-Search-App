/**
 * The pure part of the settings forms (Admin → Extension):
 * working out which settings the person really changed, and checking those
 * values before they are saved.
 */
import {
  fieldErrors,
  settingsPatchSchema,
  settingsSchema,
  type ValidationMessageKey,
} from "@/core/validation";
import type { Settings } from "@/core/types";

/**
 * The name of every setting. It is read from the validation schema so that a
 * setting added there is picked up here without anybody remembering to.
 */
const SETTING_FIELDS = settingsSchema.keyof().options;

/** The key of a validation message for each field that has a problem. */
export type SettingsProblems = Partial<Record<keyof Settings, ValidationMessageKey>>;

/** Copies one field of the draft into `changes` when it differs from the loaded value. */
function copyFieldIfChanged<Field extends keyof Settings>(
  loaded: Settings,
  draft: Partial<Settings>,
  changes: Partial<Settings>,
  field: Field,
): void {
  const draftValue = draft[field];
  // A field the page does not edit is simply missing from the draft.
  if (draftValue === undefined) return;
  if (draftValue === loaded[field]) return;
  changes[field] = draftValue;
}

/**
 * The fields of `draft` whose value differs from the loaded settings.
 *
 * Only these are sent when the form is saved. That keeps the audit log honest
 * (one entry per real change) and never overwrites a setting that somebody
 * else changed on another page in the meantime.
 */
export function changedFields(loaded: Settings, draft: Partial<Settings>): Partial<Settings> {
  const changes: Partial<Settings> = {};
  for (const field of SETTING_FIELDS) {
    copyFieldIfChanged(loaded, draft, changes, field);
  }
  return changes;
}

/** True when there is at least one changed field. */
export function hasChanges(changes: Partial<Settings>): boolean {
  return Object.keys(changes).length > 0;
}

/**
 * Checks the changed fields with the same schema the data source uses.
 * Returns an empty object when everything is valid.
 */
export function checkSettingsChanges(changes: Partial<Settings>): SettingsProblems {
  const result = settingsPatchSchema.safeParse(changes);
  if (result.success) return {};
  return fieldErrors(result.error);
}
