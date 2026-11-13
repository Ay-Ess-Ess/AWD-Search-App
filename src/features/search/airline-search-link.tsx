"use client";

/**
 * A link that opens an airline's own award search in a new tab and records
 * the search. Used by the airline buttons and by "Search again" in the list
 * of recent searches.
 *
 * It opens the FIRST flight of the trip. The other flights of a round trip
 * or a multi-city trip are opened from the trip steps under the form
 * (`TripSteps`), which `onOpened` lets the Search page show.
 */
import type { MouseEvent, ReactNode } from "react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { legQueries } from "@/core/trips";
import type { SearchQuery } from "@/core/types";
import { useCreateSearch } from "@/data/hooks";
import { useReportError } from "@/lib/use-report-error";
import { NewTabLink } from "./new-tab-link";
import type { SearchableAirline } from "./searchable-airlines";

/** Where the link points while the trip is not complete: nowhere. */
const NO_DESTINATION = "#";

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
  /** Called once the first flight is opening and the search is being recorded. */
  onOpened?: (searchable: SearchableAirline, query: SearchQuery) => void;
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
  onOpened,
  className,
  children,
}: AirlineSearchLinkProps) {
  const createSearch = useCreateSearch();
  const reportError = useReportError();
  const { airline, site } = searchable;
  const [firstFlight] = query === null ? [] : legQueries(query);

  function handleOpen(event: MouseEvent<HTMLAnchorElement>) {
    // Without this, an incomplete trip would open a second copy of this page
    // (the middle button) or jump to the top of it (a click on "#").
    if (query === null) {
      event.preventDefault();
      onIncomplete?.();
      return;
    }
    // The browser follows the link by itself. Recording the search runs
    // beside it and is not waited for; only a failure is reported.
    createSearch.mutate({ ...query, airlineId: airline.id }, { onError: reportError });
    onOpened?.(searchable, query);
  }

  return (
    <NewTabLink
      href={firstFlight === undefined ? NO_DESTINATION : site.buildSearchUrl(firstFlight)}
      aria-label={label}
      onOpen={handleOpen}
      className={variant === "text" ? className : buttonClasses({ variant, size, className })}
    >
      {children}
      <span aria-hidden="true">→</span>
    </NewTabLink>
  );
}
