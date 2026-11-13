/**
 * The health light: a small coloured dot with a label, for example the state
 * of an airline connector.
 *
 * A colour means nothing to a screen reader and little to someone who is
 * colour-blind, so the label is always there: on screen with `showLabel`,
 * otherwise as hidden text plus a tooltip.
 */
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { cn } from "@/lib/cn";

export type StatusTone = "success" | "warning" | "danger" | "neutral";

const DOT_CLASSES: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-border",
};

export function StatusDot({
  tone,
  label,
  showLabel = false,
  className,
}: {
  tone: StatusTone;
  label: string;
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5", className)}
      title={showLabel ? undefined : label}
    >
      <span
        aria-hidden="true"
        className={cn("size-2.5 shrink-0 rounded-full", DOT_CLASSES[tone])}
      />
      {showLabel ? (
        <span className="text-sm text-fg">{label}</span>
      ) : (
        <VisuallyHidden>{label}</VisuallyHidden>
      )}
    </span>
  );
}
