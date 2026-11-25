/**
 * The shape of one airport in the From / To autocomplete.
 */
import type { AirportCode } from "../types";

export interface Airport {
  /** IATA code in capital letters, e.g. "EWR". */
  code: AirportCode;
  /** Full airport name, e.g. "Newark Liberty International Airport". */
  name: string;
  /** City the airport serves, e.g. "Newark". Empty for a few airports. */
  city: string;
  /** Two-letter ISO country code, e.g. "US". */
  country: string;
  /** True for major airports. They are listed before smaller ones. */
  large: boolean;
  /**
   * True for a metropolitan "all airports" entry (code "NYC", "LON" …): not a
   * real airport but a city whose code United accepts to search every airport
   * at once. See ./metros.ts.
   */
  allAirports?: boolean;
}
