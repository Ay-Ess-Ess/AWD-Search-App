"use client";

/**
 * A small hint that appears next to an element on hover and on keyboard focus.
 *
 * The hint is extra information only. Touch screens never show it and screen
 * readers do not read it, so the element under it must make sense without it
 * (for example through its own `aria-label`).
 */
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";

/**
 * Shares the timing between all tooltips: after one has been shown, the next
 * one opens at once instead of waiting again. Mounted once at the app root.
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return <BaseTooltip.Provider delay={400}>{children}</BaseTooltip.Provider>;
}

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: ReactNode;
  /** The element the hint belongs to. It must be focusable (a button or a link) so keyboard users can reach it. */
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <BaseTooltip.Root>
      {/*
        `render` makes Base UI attach its hover and focus handlers to the
        child itself instead of wrapping it, so the child keeps its own role
        and name. The hint stays open on click: the price tag is a button that
        exists only to show its hint, and hiding it on click would be confusing.
      */}
      <BaseTooltip.Trigger render={children} closeOnClick={false} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={6} className="z-50">
          <BaseTooltip.Popup className="max-w-xs rounded-md border border-border-strong bg-surface px-2 py-1 text-xs text-fg shadow-md transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
