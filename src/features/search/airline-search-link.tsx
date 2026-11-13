"use client";

/**
 * A link that opens an airline's own award search in a new tab and records
 * the search. Used by the airline buttons and by "Search again" in the list
 * of recent searches.
 *
 * It is a real link, not a button that calls window.open: the browser opens
 * the tab itself, so a popup blocker never gets in the way.
 */
import type { MouseEvent, ReactNode } from "react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import type { SearchQuery } from "@/core/types";
import { useCreateSearch } from "@/data/hooks";
import { useReportError } from "@/lib/use-report-error";
import type { SearchableAirline } from "./searchable-airlines";

/** Where the link points while the trip is not complete: nowhere. */
const NO_DESTINATION = "#";

/** The value of `event.button` for the mouse wheel (the middle button). */
const MIDDLE_MOUSE_BUTTON = 1;

export interface AirlineSearchLinkProps {
  searchable: SearchableAirline;
  /** The trip to open, or null while the form is not valid. */
  query: SearchQuery | null;
  /** The full spoken label, e.g. "Search on United (opens in a new tab)". */
  label: string;
  /** A button look, or "text" for a plain link styled by `className`. */
  variant?: ButtonVariant | "text";
  size?: ButtonSize;
  /** Called instead of opening the airline when `query` is null. */
  onIncomplete?: () => void;
  /** Extra classes, or the whole look when `variant` is "text". */
  className?: string;
  /** The visible text. An arrow is added after it, as in the design. */
  children: ReactNode;
}

export function AirlineSearchLink({
  searchable,
  query,
  label,
  variant,
  size,
  onIncomplete,
  className,
  children,
}: AirlineSearchLinkProps) {
  const createSearch = useCreateSearch();
  const reportError = useReportError();
  const { airline, site } = searchable;

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (query === null) {
      event.preventDefault();
      onIncomplete?.();
      return;
    }
    // The browser follows the link by itself. Recording the search runs
    // beside it and is not waited for; only a failure is reported.
    createSearch.mutate({ ...query, airlineId: airline.id }, { onError: reportError });
  }

  /**
   * Pressing the mouse wheel on a link opens it in a new tab too, but the
   * browser reports that as "auxclick" and never calls onClick. Without this
   * handler such a search would not be recorded, and with an incomplete trip
   * a second copy of this page would open.
   */
  function handleAuxClick(event: MouseEvent<HTMLAnchorElement>) {
    // The right button arrives here as well. It only opens the browser's menu.
    if (event.button === MIDDLE_MOUSE_BUTTON) handleClick(event);
  }

  return (
    <a
      href={query === null ? NO_DESTINATION : site.buildSearchUrl(query)}
      // "noopener noreferrer" stops the new tab from reaching back into this one.
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      onClick={handleClick}
      onAuxClick={handleAuxClick}
      className={variant === "text" ? className : buttonClasses({ variant, size, className })}
    >
      {children}
      <span aria-hidden="true">→</span>
    </a>
  );
}
