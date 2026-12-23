"use client";

/**
 * The Search page, as in the design: a large headline, the search panel
 * (trip type, flights, travellers and one button per airline), the live
 * results of the last search, and the person's recent searches.
 *
 * "Search United" runs the airline's award search live on our search
 * computer, one search per flight, and the results appear under the form.
 * An airline without live search (or the quiet "open the airline's own
 * site" link) opens the airline's site in a new tab instead; for a trip with
 * several flights the trip steps then appear in the panel to open the others.
 *
 * This file owns the form values and wires the blocks together. Each block
 * lives in its own file in this folder.
 */
import { useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatTripRoute, toIsoDate } from "@/core/format";
import { sameTrip } from "@/core/trips";
import type { Airline, Search, SearchQuery } from "@/core/types";
import { AccountsAlert } from "@/features/admin/dashboard/accounts-alert";
import { tripCabinsText, tripDatesText } from "@/features/shared/trip-text";
import { plural, useT } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { AirlineButtons } from "./airline-buttons";
import { focusFirstField, focusFirstInvalidField } from "./focus-trip-form";
import { LiveResults } from "./live/live-results";
import { useLiveSearch } from "./live/use-live-search";
import { RecentSearches } from "./recent-searches";
import type { SearchableAirline } from "./searchable-airlines";
import { TripForm } from "./trip-form";
import { checkTrip, EMPTY_TRIP, tripFormReducer, tripFromSearch } from "./trip-form-state";
import { TripSteps, type TripLaunch } from "./trip-steps";
import { useAirports } from "./use-airports";

/** The trip steps for a trip whose first flight was just opened, or null for a one-way trip. */
function launchOf(searchable: SearchableAirline, query: SearchQuery): TripLaunch | null {
  return query.legs.length > 1 ? { searchable, query, opened: [0] } : null;
}

export function SearchScreen() {
  const t = useT();
  const now = useNow();
  const today = toIsoDate(now);
  const airports = useAirports();

  const [values, dispatch] = useReducer(tripFormReducer, EMPTY_TRIP);
  // Errors stay hidden until the person has tried to open an airline: a form
  // that is red before anything was typed only gets in the way.
  const [errorsVisible, setErrorsVisible] = useState(false);
  const [launch, setLaunch] = useState<TripLaunch | null>(null);
  const fieldsRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const live = useLiveSearch();

  // Checked on every render, so the airline links and the errors always
  // match what is in the form right now.
  const trip = checkTrip(values, today);
  // The steps belong to the trip that was opened. Once the form says
  // something else they would open the wrong flights, so they are hidden.
  const shownLaunch =
    launch !== null && trip.query !== null && sameTrip(launch.query, trip.query) ? launch : null;

  function showWhatIsMissing() {
    // flushSync puts the errors on the page before the next line runs:
    // the first invalid field can only be found once it is marked as invalid.
    flushSync(() => setErrorsVisible(true));
    focusFirstInvalidField(fieldsRef.current);
  }

  function fillFormFromSearch(search: Search) {
    dispatch({ type: "filled", values: tripFromSearch(search, airports.data ?? []) });
    // The form is above the list, so focus (and with it the view) moves there.
    focusFirstField(fieldsRef.current);
  }

  /** "Search again" on a recent search opened its first flight in a new tab. */
  function handleSearchedAgain(search: Search, searchable: SearchableAirline, query: SearchQuery) {
    const nextLaunch = launchOf(searchable, query);
    // A one-way trip is done with that one tab.
    if (nextLaunch === null) return;

    // The other flights are opened from the trip steps, which belong to the
    // trip in the form, so the form takes this trip.
    flushSync(() => {
      dispatch({ type: "filled", values: tripFromSearch(search, airports.data ?? []) });
      setLaunch(nextLaunch);
    });
    stepsRef.current?.scrollIntoView({ block: "nearest" });
  }

  function startLiveSearch(airlines: Airline[], query: SearchQuery) {
    // The new-tab steps belong to the other way of searching.
    setLaunch(null);
    flushSync(() => live.start(airlines, query));
    resultsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  /** "Search again" on a recent search of an airline with live search. */
  function handleSearchAgainLive(
    search: Search,
    searchable: SearchableAirline,
    query: SearchQuery,
  ) {
    flushSync(() =>
      dispatch({ type: "filled", values: tripFromSearch(search, airports.data ?? []) }),
    );
    startLiveSearch([searchable.airline], query);
  }

  function markLegOpened(legIndex: number) {
    setLaunch((current) =>
      current === null || current.opened.includes(legIndex)
        ? current
        : { ...current, opened: [...current.opened, legIndex] },
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1120px] px-[clamp(14px,3vw,28px)] pt-[clamp(22px,4.5vw,52px)] pb-14">
      {/* Admin-only: banned / OTP / offline account problems, where searches
          actually happen. Renders null for members and when all is well. */}
      <AccountsAlert className="mb-6" />
      <h1 className="m-0 max-w-[16ch] text-[clamp(32px,5.6vw,58px)] leading-[1.16] font-extrabold tracking-[-0.035em] text-balance">
        {t.search.hero.before}{" "}
        <span className="inline-block rounded-lg bg-accent px-[0.14em] pt-[0.04em] pb-[0.08em] leading-none text-on-accent">
          {t.search.hero.highlight}
        </span>
      </h1>
      <p className="mt-3.5 max-w-[54ch] text-[clamp(15px,1.6vw,17px)] text-pretty text-fg-muted">
        {t.search.description}
      </p>

      <TripForm
        values={values}
        dispatch={dispatch}
        errors={errorsVisible ? trip.errors : {}}
        today={today}
        fieldsRef={fieldsRef}
        actions={
          <>
            <AirlineButtons
              query={trip.query}
              onIncomplete={showWhatIsMissing}
              onOpened={(searchable, query) => setLaunch(launchOf(searchable, query))}
              onLiveSearch={startLiveSearch}
              liveBusy={live.busy}
            />
            {shownLaunch === null ? null : (
              <TripSteps launch={shownLaunch} onLegOpened={markLegOpened} sectionRef={stepsRef} />
            )}
          </>
        }
      />

      {live.trips.length > 0 ? (
        <section
          ref={resultsRef}
          aria-labelledby="live-results-heading"
          className="mt-[clamp(28px,4vw,40px)] scroll-mt-20"
        >
          <h2 id="live-results-heading" className="section-title mb-2.5">
            {t.search.results.heading}
          </h2>
          <div className="font-mono text-[clamp(26px,4.6vw,42px)] leading-[1.1] font-bold tracking-[-0.04em]">
            {formatTripRoute(live.trips[0].query)}
          </div>
          <div className="mt-[7px] text-fg-muted">
            {[
              tripDatesText(live.trips[0].query, t),
              tripCabinsText(live.trips[0].query, t),
              plural(live.trips[0].query.passengers, t.search.recent.passengers),
            ].join(" · ")}
          </div>
          <div className="mt-6 flex flex-col gap-9">
            {live.trips.map((trip) => (
              <LiveResults
                key={trip.id}
                trip={trip}
                now={now}
                onRetryLeg={(index) => live.retryLeg(trip.id, index)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <RecentSearches
        now={now}
        today={today}
        onUseAgain={fillFormFromSearch}
        onSearchedAgain={handleSearchedAgain}
        onSearchAgainLive={handleSearchAgainLive}
      />
    </div>
  );
}
