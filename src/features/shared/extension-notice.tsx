"use client";

import { Banner } from "@/components/ui/banner";
import { ExternalButtonLink } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";
import { useExtensionStatus, useSettings } from "@/data/hooks";
import { fill, useT } from "@/i18n";

/**
 * Tells the person whether the browser extension is ready, and what to do
 * when it is not. Used on the Search page and in the admin panel.
 *
 * `showWhenReady` adds a small green line for the ready state; without it
 * the component renders nothing when everything is fine.
 */
export function ExtensionNotice({ showWhenReady = false }: { showWhenReady?: boolean }) {
  const t = useT();
  const status = useExtensionStatus();
  const settings = useSettings();

  if (status.data === undefined) return null;
  const { state, version } = status.data;

  if (state === "ready") {
    if (!showWhenReady) return null;
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <StatusDot tone="success" label={t.extension.states.ready} showLabel />
        {version ? <span>· {fill(t.extension.version, { version })}</span> : null}
      </p>
    );
  }

  if (state === "signed_out") {
    return (
      <Banner tone="warning" title={t.extension.states.signed_out}>
        {t.extension.signedOutBody}
      </Banner>
    );
  }

  const downloadUrl = settings.data?.extensionDownloadUrl ?? "";
  const download =
    downloadUrl !== "" ? (
      <ExternalButtonLink href={downloadUrl} size="sm">
        {t.extension.download}
      </ExternalButtonLink>
    ) : undefined;

  if (state === "outdated") {
    return (
      <Banner tone="warning" title={t.extension.states.outdated} actions={download}>
        {fill(t.extension.outdatedBody, {
          version: version ?? "?",
          minimum: settings.data?.minExtensionVersion ?? "?",
        })}
      </Banner>
    );
  }

  return (
    <Banner tone="info" title={t.extension.notInstalledTitle} actions={download}>
      <div className="space-y-2">
        <p>{t.extension.notInstalledBody}</p>
        <ol className="list-decimal space-y-0.5 pl-5">
          {t.extension.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {downloadUrl === "" ? <p className="text-fg-muted">{t.extension.noDownloadYet}</p> : null}
      </div>
    </Banner>
  );
}
