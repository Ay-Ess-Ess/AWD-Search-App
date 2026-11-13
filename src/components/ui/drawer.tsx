"use client";

/**
 * A modal panel that slides in from the right edge of the screen.
 *
 * Use it for a longer form that should keep the page behind it in view (the
 * pricing rule editor lives in one). It is a Base UI dialog with a different
 * shape, so focus is trapped inside, Escape closes it, and focus returns to
 * where it was afterwards.
 */
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

import { firstFieldIn } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

const WIDTH_CLASSES: Record<"md" | "lg", string> = {
  md: "max-w-md",
  lg: "max-w-2xl",
};

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Usually the action buttons. They stay at the bottom while the body scrolls. */
  footer?: ReactNode;
  width?: "md" | "lg";
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  width = "md",
}: DrawerProps) {
  const t = useT();
  const bodyRef = useRef<HTMLDivElement>(null);

  // Base UI calls this once the drawer has opened, so the body is on the page by then.
  function chooseInitialFocus() {
    return firstFieldIn(bodyRef.current);
  }

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-overlay transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <BaseDialog.Viewport className="fixed inset-0 z-50 flex justify-end">
          <BaseDialog.Popup
            initialFocus={chooseInitialFocus}
            className={cn(
              "flex h-full w-full flex-col border-l border-border bg-surface text-fg shadow-lg transition-transform duration-150 data-ending-style:translate-x-full data-starting-style:translate-x-full",
              WIDTH_CLASSES[width],
            )}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border py-3 pr-3 pl-4">
              <div className="min-w-0 space-y-1 py-0.5">
                <BaseDialog.Title className="text-lg font-semibold">{title}</BaseDialog.Title>
                {description !== undefined ? (
                  <BaseDialog.Description className="text-sm text-fg-muted">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <BaseDialog.Close render={<IconButton label={t.ui.close} size="sm" />}>
                <X className="size-4" aria-hidden="true" />
              </BaseDialog.Close>
            </div>

            {/* The body takes all the space that is left and scrolls, which keeps the footer at the bottom. */}
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto p-4">
              {children}
            </div>

            {footer !== undefined ? (
              <div className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
                {footer}
              </div>
            ) : null}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
