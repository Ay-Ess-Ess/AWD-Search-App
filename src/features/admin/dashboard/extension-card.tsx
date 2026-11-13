"use client";

/**
 * The "Extension in this browser" card of the admin dashboard: whether the
 * browser extension of the person looking at the dashboard is ready.
 */
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useExtensionStatus } from "@/data/hooks";
import { ExtensionNotice } from "@/features/shared/extension-notice";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

export function ExtensionCard() {
  const t = useT();
  // ExtensionNotice reads the same status itself, but it shows nothing while
  // the status is loading or after it failed. The card must not look empty in
  // those two cases, so it handles them here. Both reads share one request.
  const status = useExtensionStatus();

  function renderStatus() {
    if (status.isPending) return <Skeleton className="h-5 w-48" />;
    if (status.isError) {
      return <LoadError error={status.error} onRetry={() => status.refetch()} />;
    }
    return <ExtensionNotice showWhenReady />;
  }

  return (
    <Card>
      <CardHeader
        title={t.adminDashboard.extension.heading}
        actions={
          <ButtonLink href={ROUTES.manageExtension} size="sm">
            {t.adminDashboard.extension.manage}
          </ButtonLink>
        }
      />
      <CardBody>{renderStatus()}</CardBody>
    </Card>
  );
}
