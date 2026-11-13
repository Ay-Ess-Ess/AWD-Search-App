"use client";

/**
 * A small panel that opens next to the button that was clicked.
 *
 * Unlike a dialog it does not block the page: clicking outside or pressing
 * Escape closes it. Use it for a few settings or details (the account panel).
 */
import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";

export function Popover({
  trigger,
  title,
  children,
  align = "start",
  open,
  onOpenChange,
}: {
  /** The element that opens the panel. It must be a <button> (the kit's Button and IconButton are). */
  trigger: ReactElement;
  /** Names the panel for screen readers. It is not shown on screen. */
  title: string;
  children: ReactNode;
  align?: "start" | "center" | "end";
  /** Pass `open` and `onOpenChange` together to control the panel from outside. Leave both out and it manages itself. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner align={align} sideOffset={8} className="z-50">
          <BasePopover.Popup
            aria-label={title}
            className="max-w-[var(--available-width)] rounded-xl border border-border bg-surface p-4 text-fg shadow-lg transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0"
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
