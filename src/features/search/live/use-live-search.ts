"use client";

/**
 * Runs a live search for a whole trip, on one airline or on several at once.
 * Each airline gets its own result block (one search per flight). The searches
 * all start together: the search computer spreads them across its free account
 * windows and runs as many at once as its window cap allows, so several airlines
 * (and several accounts of one airline) search in parallel instead of one after
 * another. Every airline's trip is also recorded in the search history.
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
  /** Unique per run and airline, so old answers never land in a newer trip. */
  id: string;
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
  // One trip per airline the current run searches, in the order they were chosen.
  const [trips, setTrips] = useState<LiveTrip[]>([]);
  const latestRun = useRef(0);

  function updateLeg(runId: number, tripId: string, index: number, change: Partial<LegSearch>) {
    // A newer run replaced this one: drop its late answers.
    if (latestRun.current !== runId) return;
    setTrips((current) =>
      current.map((trip) =>
        trip.id !== tripId
          ? trip
          : {
              ...trip,
              legs: trip.legs.map((leg, legIndex) =>
                legIndex === index ? { ...leg, ...change } : leg,
              ),
            },
      ),
    );
  }

  async function runLeg(runId: number, trip: LiveTrip, index: number, leg: LegQuery) {
    updateLeg(runId, trip.id, index, { state: "searching", result: null });
    let result: AwardSearchResult;
    try {
      result = await searchFlight.mutateAsync({ airlineCode: trip.airline.code, leg });
    } catch (error) {
      reportError(error);
      result = REQUEST_FAILED;
    }
    updateLeg(runId, trip.id, index, { state: "done", result });
  }

  async function runTrips(runId: number, airlines: Airline[], query: SearchQuery) {
    const legs = legQueries(query);
    const built: LiveTrip[] = airlines.map((airline) => ({
      id: `${runId}:${airline.id}`,
      airline,
      query,
      legs: legs.map((leg) => ({ leg, state: "waiting" as const, result: null })),
    }));
    setTrips(built);

    // Start every airline, and every flight within it, at once. The worker is
    // what actually limits how many run together (its free windows and the
    // window cap); a newer run replaces this one, and updateLeg's guard drops
    // any answers that land after it.
    await Promise.all(
      built.map((trip) => {
        if (latestRun.current !== runId) return Promise.resolve();
        createSearch.mutate({ ...query, airlineId: trip.airline.id }, { onError: reportError });
        return Promise.all(
          trip.legs.map((legSearch, index) => runLeg(runId, trip, index, legSearch.leg)),
        );
      }),
    );
  }

  function start(airlines: Airline[], query: SearchQuery) {
    if (airlines.length === 0) return;
    latestRun.current += 1;
    void runTrips(latestRun.current, airlines, query);
  }

  /** Searches one flight of one airline's block again. */
  function retryLeg(tripId: string, index: number) {
    const trip = trips.find((candidate) => candidate.id === tripId);
    const leg = trip?.legs[index];
    if (trip === undefined || leg === undefined || leg.state !== "done") return;
    void runLeg(latestRun.current, trip, index, leg.leg);
  }

  const busy = trips.some((trip) => trip.legs.some((leg) => leg.state !== "done"));

  return {
    trips,
    busy,
    start: (airlines: Airline[], query: SearchQuery) => start(airlines, query),
    retryLeg,
  };
}
