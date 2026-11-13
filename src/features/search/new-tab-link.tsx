"use client";

/**
 * A link that opens in a new tab and tells its owner each time it is opened,
 * whichever way that happens: a click, the Enter key, or the mouse wheel.
 *
 * It is a real link, not a button that calls window.open: the browser opens
 * the tab itself, so a popup blocker never gets in the way.
 */
import type { ComponentPropsWithoutRef, MouseEvent } from "react";

/** The value of `event.button` for the mouse wheel (the middle button). */
const MIDDLE_MOUSE_BUTTON = 1;

export interface NewTabLinkProps extends Omit<
  ComponentPropsWithoutRef<"a">,
  "target" | "rel" | "onClick" | "onAuxClick"
> {
  href: string;
  /** Called when the link is followed. `event.preventDefault()` keeps the tab from opening. */
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export function NewTabLink({ onOpen, ...linkProps }: NewTabLinkProps) {
  /**
   * Pressing the mouse wheel on a link opens it in a new tab too, but the
   * browser reports that as "auxclick" and never calls onClick.
   */
  function handleAuxClick(event: MouseEvent<HTMLAnchorElement>) {
    // The right button arrives here as well. It only opens the browser's menu.
    if (event.button === MIDDLE_MOUSE_BUTTON) onOpen(event);
  }

  return (
    <a
      {...linkProps}
      // "noopener noreferrer" stops the new tab from reaching back into this one.
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
      onAuxClick={handleAuxClick}
    />
  );
}
