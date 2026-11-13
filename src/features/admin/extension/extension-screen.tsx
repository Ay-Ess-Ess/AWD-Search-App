"use client";

/**
 * Admin → Extension: the state of the extension in this browser, where the
 * team downloads it, the oldest version that is still accepted, the message
 * in its overlay bar, and the install steps.
 */
import { PageHeader } from "@/components/ui/page-header";
import { SettingsCardSkeleton } from "@/features/admin/settings-form/settings-card-skeleton";
import { SettingsLoader } from "@/features/admin/settings-form/settings-loader";
import { useCan } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";

import { ExtensionSettingsForm } from "./extension-settings-form";
import { ExtensionStatusCard } from "./extension-status-card";
import { InstallStepsCard } from "./install-steps-card";

export function ExtensionScreen() {
  const t = useT();
  const canManage = useCan("content.manage");

  return (
    <>
      <PageHeader title={t.adminExtension.title} description={t.adminExtension.description} />

      <ExtensionStatusCard />

      <SettingsLoader
        skeleton={
          <>
            <SettingsCardSkeleton title={t.adminExtension.distribution.heading} fields={2} />
            <SettingsCardSkeleton title={t.adminExtension.overlay.heading} fields={1} />
          </>
        }
      >
        {(settings) => <ExtensionSettingsForm settings={settings} canManage={canManage} />}
      </SettingsLoader>

      <InstallStepsCard />
    </>
  );
}
