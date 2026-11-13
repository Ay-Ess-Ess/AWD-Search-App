"use client";

/**
 * The "In this browser" card of Admin → Extension: whether the extension is
 * installed, signed in and up to date in the browser the admin is using.
 */
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useExtensionStatus } from "@/data/hooks";
import { ExtensionNotice } from "@/features/shared/extension-notice";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";

export function ExtensionStatusCard() {
  const t = useT();
  // ExtensionNotice reads the same status itself. It is read here as well
  // because the notice shows nothing while loading or after a failure, and
  // an empty card would look broken.
  const status = useExtensionStatus();

  function renderStatus() {
    if (status.data !== undefined) return <ExtensionNotice showWhenReady />;

    if (status.isError) {
      return <LoadError error={status.error} onRetry={() => status.refetch()} />;
    }

    return (
      <div role="status">
        <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader title={t.adminExtension.status.heading} />
      <CardBody>{renderStatus()}</CardBody>
    </Card>
  );
}
