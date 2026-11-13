"use client";

/**
 * What the Points pricing screen shows while the rules are loading: three
 * cards of grey bars, shaped like the rules table, the calculator and the
 * history that will take their place.
 */
import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

/** A card with a title bar and a few rows. */
function SkeletonCard({ rows }: { rows: number }) {
  return (
    <Card>
      <div className="border-b border-border px-4 py-3">
        <Skeleton className="h-6 w-40" />
      </div>
      <CardBody className="space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className="h-5 w-full" />
        ))}
      </CardBody>
    </Card>
  );
}

export function PricingSkeleton() {
  const t = useT();

  return (
    <>
      {/* The grey bars are hidden from screen readers, so this line tells them about the wait. */}
      <VisuallyHidden role="status">{t.common.states.loading}</VisuallyHidden>
      <SkeletonCard rows={3} />
      <SkeletonCard rows={2} />
      <SkeletonCard rows={4} />
    </>
  );
}
