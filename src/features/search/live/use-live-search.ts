"use client";

/**
 * Runs a live search for a whole trip: one search per flight, one after the
 * other (the search computer runs one search at a time anyway), and keeps
 * what each flight's search answered. The trip is also recorded in the
 * search history, like every search.
 */
import { useRef, useState } from "react";
import type { AwardSearchResult } from "@/core/award-search";
import { legQueries } from "@/core/trips";
import type { Airline, LegQuery, SearchQuery } from "@/core/types";
import { useCreateSearch, useSearchFlight } from "@/data/hooks";
import { useReportError } from "@/lib/use-report-error";

export type LegSearchState = "waiting" | "searching" | "done";

export interface LegSearch {
  leg: LegQuery;
  state: LegSearchState;
  /** Set once the flight's search answered. */
  result: AwardSearchResult | null;
}

export interface LiveTrip {
  /** Changes with every new search, so old answers never land in a newer trip. */
  id: number;
  airline: Airline;
  query: SearchQuery;
  legs: LegSearch[];
}

/** What a flight shows when the request itself failed (it is also reported). */
const REQUEST_FAILED: AwardSearchResult = {
  ok: false,
  reason: "worker_offline",
  accountId: null,
  accountLabel: null,
  detail: null,
};

export function useLiveSearch() {
  const searchFlight = useSearchFlight();
  const createSearch = useCreateSearch();
  const reportError = useReportError();
  const [trip, setTrip] = useState<LiveTrip | null>(null);
  const latestId = useRef(0);

  function updateLeg(tripId: number, index: number, change: Partial<LegSearch>) {
    setTrip((current) =>
      current === null || current.id !== tripId
        ? current
        : {
            ...current,
            legs: current.legs.map((leg, legIndex) =>
              legIndex === index ? { ...leg, ...change } : leg,
            ),
          },
    );
  }

  async function runLeg(tripId: number, airline: Airline, index: number, leg: LegQuery) {
    updateLeg(tripId, index, { state: "searching", result: null });
    let result: AwardSearchResult;
    try {
      result = await searchFlight.mutateAsync({ airlineId: airline.id, leg });
    } catch (error) {
      reportError(error);
      result = REQUEST_FAILED;
    }
    updateLeg(tripId, index, { state: "done", result });
  }

  async function runTrip(airline: Airline, query: SearchQuery) {
    latestId.current += 1;
    const tripId = latestId.current;
    createSearch.mutate({ ...query, airlineId: airline.id }, { onError: reportError });

    const legs = legQueries(query);
    setTrip({
      id: tripId,
      airline,
      query,
      legs: legs.map((leg) => ({ leg, state: "waiting", result: null })),
    });
    for (const [index, leg] of legs.entries()) {
      // A newer search replaced this one: stop asking for its flights.
      if (latestId.current !== tripId) return;
      await runLeg(tripId, airline, index, leg);
    }
  }

  /** Searches one flight of the shown trip again. */
  function retryLeg(index: number) {
    const leg = trip?.legs[index];
    if (trip === null || leg === undefined || leg.state !== "done") return;
    void runLeg(trip.id, trip.airline, index, leg.leg);
  }

  const busy = trip !== null && trip.legs.some((leg) => leg.state !== "done");

  return {
    trip,
    busy,
    start: (airline: Airline, query: SearchQuery) => void runTrip(airline, query),
    retryLeg,
  };
}
