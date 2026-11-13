"use client";

/**
 * A card with grey placeholders in the shape of form fields (a short label
 * line above a wider input box). Shown while the settings are loading.
 */
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

export function SettingsCardSkeleton({ title, fields }: { title: string; fields: number }) {
  const t = useT();
  // The numbers are only needed as React keys.
  const fieldNumbers = Array.from({ length: fields }, (_, index) => index);

  return (
    <Card>
      <CardHeader title={title} />
      <CardBody role="status" className="space-y-4">
        <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
        {fieldNumbers.map((fieldNumber) => (
          <div key={fieldNumber} className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full max-w-xl" />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
