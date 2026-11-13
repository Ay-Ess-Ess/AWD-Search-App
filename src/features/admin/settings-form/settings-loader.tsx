"use client";

/**
 * Loads the settings for a settings form and handles the waiting and the
 * failure, so the form itself only ever sees settings that are there.
 */
import type { ReactNode } from "react";

import type { Settings } from "@/core/types";
import { useSettings } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";

export function SettingsLoader({
  skeleton,
  children,
}: {
  /** Shown while the settings are loading for the first time. */
  skeleton: ReactNode;
  children: (settings: Settings) => ReactNode;
}) {
  const settings = useSettings();

  if (settings.data === undefined) {
    if (settings.isError) {
      return <LoadError error={settings.error} onRetry={() => settings.refetch()} />;
    }
    return skeleton;
  }

  return (
    <>
      {/*
        A reload in the background can fail while older settings are still on
        screen. The form stays (taking it away would throw away what the
        person typed) and the error is shown above it.
      */}
      {settings.isError ? (
        <LoadError error={settings.error} onRetry={() => settings.refetch()} />
      ) : null}
      {children(settings.data)}
    </>
  );
}
