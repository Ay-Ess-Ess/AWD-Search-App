"use client";

/**
 * The airport list for the From / To fields.
 *
 * The list is a separate download of a few thousand airports, so it goes
 * through TanStack Query: every component that asks shares one download and
 * gets the usual loading and error states.
 */
import { useQuery } from "@tanstack/react-query";
import { loadAirports } from "@/core/airports";

export function useAirports() {
  return useQuery({
    queryKey: ["airports"],
    queryFn: loadAirports,
    // Airports do not change while the page is open: never load them twice.
    staleTime: Infinity,
  });
}
