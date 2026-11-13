/**
 * What a list, table or page shows when there is nothing to show: an
 * optional icon, a short title, an explanation and one action.
 */
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Use 1 when the empty state is the whole page and so carries its title. */
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <div className={cn("flex flex-col items-center px-4 py-10 text-center", className)}>
      {icon ? <div className="mb-3 text-fg-subtle">{icon}</div> : null}
      <Heading className="text-base font-semibold text-fg">{title}</Heading>
      {description ? (
        <div className="mt-1 max-w-md text-sm text-fg-muted">{description}</div>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
