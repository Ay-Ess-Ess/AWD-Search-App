"use client";

/**
 * The editable part of Admin → Extension: the "Download and version" card,
 * the "Overlay message" card and one Save / Discard pair for both.
 */
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Settings } from "@/core/types";
import { CountedTextarea } from "@/features/admin/settings-form/counted-textarea";
import { SettingsForm, SettingsFormActions } from "@/features/admin/settings-form/settings-form";
import { MAX_OVERLAY_LENGTH } from "@/core/validation";
import { useSettingsDraft } from "@/features/admin/settings-form/use-settings-draft";
import { useT } from "@/i18n";

export function ExtensionSettingsForm({
  settings,
  canManage,
}: {
  settings: Settings;
  canManage: boolean;
}) {
  const t = useT();
  const words = t.adminExtension;
  const draft = useSettingsDraft(settings, words.saved);

  return (
    <SettingsForm draft={draft}>
      <Card>
        <CardHeader title={words.distribution.heading} />
        <CardBody className="space-y-4">
          <Field
            label={words.distribution.downloadUrl}
            hint={words.distribution.downloadUrlHint}
            error={draft.errorFor("extensionDownloadUrl")}
          >
            {(control) => (
              // The width sits on a wrapper because the input always fills its container.
              <div className="max-w-xl">
                <Input
                  {...control}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  readOnly={!canManage}
                  value={draft.values.extensionDownloadUrl}
                  onChange={(event) => draft.setValue("extensionDownloadUrl", event.target.value)}
                />
              </div>
            )}
          </Field>

          <Field
            label={words.distribution.minVersion}
            hint={words.distribution.minVersionHint}
            error={draft.errorFor("minExtensionVersion")}
          >
            {(control) => (
              <div className="w-32">
                <Input
                  {...control}
                  type="text"
                  autoComplete="off"
                  className="tabular-nums"
                  readOnly={!canManage}
                  value={draft.values.minExtensionVersion}
                  onChange={(event) => draft.setValue("minExtensionVersion", event.target.value)}
                />
              </div>
            )}
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={words.overlay.heading} />
        <CardBody>
          <div className="max-w-xl">
            <CountedTextarea
              label={words.overlay.message}
              hint={words.overlay.messageHint}
              error={draft.errorFor("overlayMessage")}
              value={draft.values.overlayMessage}
              onChange={(value) => draft.setValue("overlayMessage", value)}
              maxLength={MAX_OVERLAY_LENGTH}
              countTemplate={words.overlay.characters}
              readOnly={!canManage}
              rows={2}
            />
          </div>
        </CardBody>
      </Card>

      {canManage ? <SettingsFormActions draft={draft} /> : null}
    </SettingsForm>
  );
}
