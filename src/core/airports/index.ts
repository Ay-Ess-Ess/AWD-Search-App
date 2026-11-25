/**
 * Public entry point of the airport list and its search.
 */
export type { Airport } from "./types";
export { loadAirports } from "./load";
export { metroAirport, metroForQuery } from "./metros";
export { airportLabel, findAirport, searchAirports } from "./search";
