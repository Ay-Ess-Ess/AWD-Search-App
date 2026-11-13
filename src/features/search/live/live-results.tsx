"use client";

/**
 * The live results under the search form, as in the design's results list:
 * the trip in large monospaced capitals with its details under it, one step
 * card per flight for round trips and multi-city trips (each shows how its
 * search is going and opens that flight's results), and the results of the
 * chosen flight.
 */
import { useState, type Ref } from "react";
import { formatRoute, formatTripRoute } from "@/core/format";
import { tripCabinsText, tripDatesText } from "@/features/shared/trip-text";
import { fill, plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { legTitle } from "../leg-title";
import { LegResults, legStateText } from "./leg-results";
import type { LiveTrip } from "./use-live-search";

export function LiveResults({
  trip,
  now,
  onRetryLeg,
  sectionRef,
}: {
  trip: LiveTrip;
  now: Date;
  onRetryLeg: (index: number) => void;
  sectionRef?: Ref<HTMLElement>;
}) {
  const t = useT();
  const texts = t.search.results;
  const [activeIndex, setActiveIndex] = useState(0);
  const { query, airline } = trip;
  const active = trip.legs[activeIndex] ?? trip.legs[0];
  const multiLeg = trip.legs.length > 1;

  const details = [
    tripDatesText(query, t),
    tripCabinsText(query, t),
    plural(query.passengers, t.search.recent.passengers),
    airline.name,
  ].join(" · ");

  return (
    <section
      ref={sectionRef}
      aria-labelledby="live-results-heading"
      className="mt-[clamp(28px,4vw,40px)] scroll-mt-20"
    >
      <h2 id="live-results-heading" className="section-title mb-2.5">
        {texts.heading}
      </h2>
      <div className="font-mono text-[clamp(26px,4.6vw,42px)] leading-[1.1] font-bold tracking-[-0.04em]">
        {formatTripRoute(query)}
      </div>
      <div className="mt-[7px] text-fg-muted">{details}</div>

      {multiLeg ? (
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-2">
          {trip.legs.map((legSearch, index) => {
            const isActive = index === activeIndex;
            const title = fill(texts.stepTitle, {
              number: index + 1,
              leg: legTitle(t, query.tripType, index),
            });
            const failed = legSearch.state === "done" && legSearch.result?.ok === false;
            return (
              <button
                key={index}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  "grid min-h-[78px] content-start gap-0.5 rounded-field border bg-surface px-3 py-2.5 text-left text-fg",
                  isActive
                    ? "border-fg shadow-[inset_0_0_0_1px_var(--color-fg)]"
                    : "border-border hover:border-fg",
                )}
              >
                <span className="flex justify-between gap-2 text-[11px] font-bold tracking-[0.08em] uppercase">
                  <span className="text-fg-muted">{title}</span>
                  <span className={failed ? "text-danger" : "text-fg-muted"}>
                    {legStateText(legSearch, t)}
                  </span>
                </span>
                <span className="font-mono text-base font-bold">
                  {formatRoute(legSearch.leg.origin, legSearch.leg.destination)}
                </span>
                <span className="text-sm text-fg-muted">
                  {t.common.cabins[legSearch.leg.cabin]}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {multiLeg ? (
        <div className="mt-5 text-[clamp(17px,2.2vw,20px)] font-extrabold">
          {fill(texts.legHead, {
            leg: legTitle(t, query.tripType, activeIndex),
            from: active.leg.origin,
            to: active.leg.destination,
          })}
        </div>
      ) : null}

      <LegResults
        key={`${trip.id}-${activeIndex}`}
        legSearch={active}
        airlineName={airline.name}
        airlineId={airline.id}
        now={now}
        onRetry={() => onRetryLeg(activeIndex)}
      />
    </section>
  );
}
