import { formatDateTime, formatRelativeTime } from "@/core/format";
import type { IsoDateTime } from "@/core/types";

/** "12 min. ago", with the exact date and time shown on hover. */
export function RelativeTime({
  value,
  now,
  className,
}: {
  value: IsoDateTime;
  now: Date;
  className?: string;
}) {
  return (
    <time dateTime={value} title={formatDateTime(value)} className={className}>
      {formatRelativeTime(value, now)}
    </time>
  );
}
