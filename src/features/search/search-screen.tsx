"use client";

/**
 * The Search page: a trip form, one button per airline that opens the
 * airline's own award search in a new tab, and the person's recent searches.
 *
 * This file owns the form values and wires the three blocks together. Each
 * block lives in its own file in this folder.
 */
import { useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PageHeader } from "@/components/ui/page-header";
import { toIsoDate } from "@/core/format";
import type { Search } from "@/core/types";
import { PageContainer } from "@/features/shell/page-container";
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
    <PageContainer width="narrow">
      <PageHeader title={t.search.title} description={t.search.description} />
      <TripForm
        values={values}
        dispatch={dispatch}
        errors={errorsVisible ? trip.errors : {}}
        today={today}
        fieldsRef={fieldsRef}
      />
      <AirlineButtons
        query={trip.query}
        showFixFormNote={errorsVisible}
        onIncomplete={showWhatIsMissing}
      />
      <RecentSearches now={now} today={today} onUseAgain={fillFormFromSearch} />
    </PageContainer>
  );
}
