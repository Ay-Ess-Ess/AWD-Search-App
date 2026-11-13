"use client";

/**
 * The Search page, as in the design: a large headline, the search panel
 * (trip fields, travellers and one button per airline that opens the
 * airline's own award search in a new tab), and the person's recent
 * searches under it.
 *
 * This file owns the form values and wires the blocks together. Each block
 * lives in its own file in this folder.
 */
import { useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toIsoDate } from "@/core/format";
import type { Search } from "@/core/types";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";
import { AirlineButtons } from "./airline-buttons";
import { focusFirstField, focusFirstInvalidField } from "./focus-trip-form";
import { RecentSearches } from "./recent-searches";
import { TripForm } from "./trip-form";
import { checkTrip, EMPTY_TRIP, tripFormReducer, tripFromSearch } from "./trip-form-state";
import { useAirports } from "./use-airports";

export function SearchScreen() {
  const t = useT();
  const now = useNow();
  const today = toIsoDate(now);
  const airports = useAirports();

  const [values, dispatch] = useReducer(tripFormReducer, EMPTY_TRIP);
  // Errors stay hidden until the person has tried to open an airline: a form
  // that is red before anything was typed only gets in the way.
  const [errorsVisible, setErrorsVisible] = useState(false);
  const fieldsRef = useRef<HTMLDivElement>(null);

  // Checked on every render, so the airline links and the errors always
  // match what is in the form right now.
  const trip = checkTrip(values, today);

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

  return (
    <div className="mx-auto w-full max-w-[1120px] px-[clamp(14px,3vw,28px)] pt-[clamp(22px,4.5vw,52px)] pb-14">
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
        actions={<AirlineButtons query={trip.query} onIncomplete={showWhatIsMissing} />}
      />

      <RecentSearches now={now} today={today} onUseAgain={fillFormFromSearch} />
    </div>
  );
}
