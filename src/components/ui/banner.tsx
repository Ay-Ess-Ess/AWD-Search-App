"use client";

/**
 * A message across the top of a page or a section: information, a success,
 * a warning or a problem. It can carry a title, actions and a dismiss button.
 */
import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

export type BannerTone = "info" | "success" | "warning" | "danger";

// Each tone has its own icon as well as its own colour, so the kind of
// message is clear without seeing the colour.
const TONE_ICONS: Record<BannerTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

const TONE_BOX_CLASSES: Record<BannerTone, string> = {
  info: "bg-accent-soft",
  success: "bg-success-soft",
  warning: "bg-warning-soft",
  danger: "bg-danger-soft",
};

const TONE_ICON_CLASSES: Record<BannerTone, string> = {
  info: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export function Banner({
  tone = "info",
  title,
  children,
  actions,
  onDismiss,
  dismissLabel,
  announce = true,
  className,
}: {
  tone?: BannerTone;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  /** When given, a close button is shown and this runs when it is pressed. */
  onDismiss?: () => void;
  dismissLabel?: string;
  /**
   * False keeps screen readers from reading the banner out when it appears
   * or changes. Use it for a preview that follows what somebody is typing.
   */
  announce?: boolean;
  className?: string;
}) {
  const t = useT();
  const ToneIcon = TONE_ICONS[tone];

  return (
    <div
      // A problem interrupts the screen reader; everything else waits its turn.
      role={announce ? (tone === "danger" ? "alert" : "status") : undefined}
      className={cn(
        "flex items-start gap-2.5 rounded-md border border-border px-3 py-2.5 text-base text-fg",
        TONE_BOX_CLASSES[tone],
        className,
      )}
    >
      <ToneIcon
        aria-hidden="true"
        className={cn("mt-0.5 size-4 shrink-0", TONE_ICON_CLASSES[tone])}
      />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-medium">{title}</p> : null}
        <div>{children}</div>
        {actions ? <div className="mt-2 flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {onDismiss ? (
        // Pulled up and right a little so the icon lines up with the first line of text.
        <IconButton
          label={dismissLabel ?? t.ui.dismiss}
          size="sm"
          onClick={onDismiss}
          className="-mt-1 -mr-1"
        >
          <X aria-hidden="true" className="size-4" />
        </IconButton>
      ) : null}
    </div>
  );
}
