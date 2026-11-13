"use client";

/**
 * The flights of a round trip or a multi-city trip after its search was
 * started, as the step cards of the design ("1 · Outbound — Chosen ✓"):
 * one card per flight that opens that flight's award search on the airline's
 * site. The first flight is open already (the airline button opened it); a
 * card turns to "Opened ✓" once its flight was opened.
 */
import type { RefObject } from "react";
import { formatDayLabel, formatRoute } from "@/core/format";
import { legQueries } from "@/core/trips";
import type { SearchQuery } from "@/core/types";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { legTitle } from "./leg-title";
import { NewTabLink } from "./new-tab-link";
import type { SearchableAirline } from "./searchable-airlines";

/** A trip whose search was started on an airline's site. */
export interface TripLaunch {
  searchable: SearchableAirline;
  query: SearchQuery;
  /** The flights opened so far, by their place in the trip (0 is the first). */
  opened: readonly number[];
}

export interface TripStepsProps {
  launch: TripLaunch;
  onLegOpened: (legIndex: number) => void;
  /** Lets the Search page scroll the cards into view. */
  sectionRef: RefObject<HTMLElement | null>;
}

export function TripSteps({ launch, onLegOpened, sectionRef }: TripStepsProps) {
  const t = useT();
  const { airline, site } = launch.searchable;
  const airlineName = airline.name;

  return (
    <section
      ref={sectionRef}
      aria-label={fill(t.search.trip.heading, { airline: airlineName })}
      // Scrolled into view after "Search again" on a trip with several flights.
      className="grid scroll-mt-20 gap-2.5 border-t border-border pt-3.5"
    >
      <div>
        <h2 className="section-title">{fill(t.search.trip.heading, { airline: airlineName })}</h2>
        <p className="mt-1 text-sm text-fg-muted">
          {fill(t.search.trip.body, { airline: airlineName })}
        </p>
      </div>

      <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-2">
        {legQueries(launch.query).map((leg, index) => {
          const title = legTitle(t, launch.query.tripType, index);
          const route = formatRoute(leg.origin, leg.destination);
          const opened = launch.opened.includes(index);
          const label = fill(opened ? t.search.trip.openedLabel : t.search.trip.openLabel, {
            leg: title,
            route,
            airline: airlineName,
          });

          return (
            // The place in the trip never changes while the cards are shown.
            <li key={index}>
              <NewTabLink
                href={site.buildSearchUrl(leg)}
                aria-label={label}
                onOpen={() => onLegOpened(index)}
                className={cn(
                  "grid min-h-[78px] content-start gap-0.5 rounded-field border bg-bg px-3 py-2.5 text-fg transition-colors duration-150 hover:border-fg",
                  // The flight still to open stands out with the ink ring of the design's active step.
                  opened ? "border-border" : "border-fg shadow-[inset_0_0_0_1px_var(--color-fg)]",
                )}
              >
                <span className="label-caps flex justify-between gap-2">
                  <span>{fill(t.search.trip.step, { number: index + 1, leg: title })}</span>
                  <span className={opened ? "text-success" : "text-fg"}>
                    {opened ? `${t.search.trip.opened} ✓` : `${t.search.trip.open} ↗`}
                  </span>
                </span>
                <span className="font-mono text-base font-bold">{route}</span>
                <span className="text-[13px] text-fg-muted">
                  {formatDayLabel(leg.date, false)} · {t.common.cabins[leg.cabin]}
                </span>
              </NewTabLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
