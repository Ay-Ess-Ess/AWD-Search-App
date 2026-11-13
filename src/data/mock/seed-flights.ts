/**
 * The invented searches and award options the demo starts with. Everything
 * is written relative to "now" (searched 12 minutes ago, flying in 21 days),
 * so the data looks fresh whenever the demo is opened or reset.
 *
 * The flights are made up. Airport codes are real so the screens look right.
 */
import type {
  AirportCode,
  Cabin,
  Id,
  SavedOption,
  Search,
  TripLeg,
  TripType,
  User,
} from "@/core/types";
import { MIRA_EMAIL, OWNER_EMAIL, SAM_EMAIL } from "./accounts";
import { atTime, calendarDayAhead, dayAfter, minutesAgo } from "./dates";

/** United prints "Saver Award" on its cheaper awards and no label on standard ones. */
const SAVER = "Saver Award";

/** The usual taxes on a United award that starts in the United States. */
const US_TAXES = 5.6;

interface SeedOption {
  flightNumbers: string[];
  /** Clock time at the origin airport, e.g. "18:05". */
  departs: string;
  /** Clock time at the destination airport. */
  arrives: string;
  arrivesNextDay: boolean;
  cabin: Cabin;
  awardLabel: string | null;
  miles: number;
  /** Left out for a plain United flight with the usual taxes. */
  taxes?: number;
  seatsLeft?: number;
  stopAirports?: AirportCode[];
  operatingAirlines?: string[];
}

interface SeedLeg {
  origin: AirportCode;
  destination: AirportCode;
  /** The flight date, in days from today. */
  daysAhead: number;
  cabin: Cabin;
}

interface SeedSearch {
  tripType: TripType;
  legs: SeedLeg[];
  passengers: number;
  /** Email of the team member who ran the search and saw its options. */
  searchedBy: string;
  minutesAgo: number;
  /** Options seen on the results page of the trip's first flight. */
  options: SeedOption[];
}

const MINUTES_PER_HOUR = 60;

/** Listed newest first, the order in which the state keeps searches. */
const SEED_SEARCHES: readonly SeedSearch[] = [
  {
    // No options yet: this one only appears under "recent searches".
    tripType: "one_way",
    legs: [{ origin: "LAX", destination: "SYD", daysAhead: 60, cabin: "business" }],
    passengers: 1,
    searchedBy: MIRA_EMAIL,
    minutesAgo: 5,
    options: [],
  },
  {
    tripType: "round_trip",
    legs: [
      { origin: "EWR", destination: "LHR", daysAhead: 21, cabin: "business" },
      { origin: "LHR", destination: "EWR", daysAhead: 28, cabin: "business" },
    ],
    passengers: 1,
    searchedBy: SAM_EMAIL,
    minutesAgo: 12,
    options: [
      {
        flightNumbers: ["UA 110"],
        departs: "18:05",
        arrives: "06:20",
        arrivesNextDay: true,
        cabin: "business",
        awardLabel: SAVER,
        miles: 80_000,
        seatsLeft: 2,
      },
      {
        flightNumbers: ["UA 14"],
        departs: "21:30",
        arrives: "09:45",
        arrivesNextDay: true,
        cabin: "business",
        awardLabel: null,
        miles: 155_000,
      },
      {
        flightNumbers: ["UA 960", "LH 902"],
        departs: "17:45",
        arrives: "10:10",
        arrivesNextDay: true,
        cabin: "business",
        awardLabel: SAVER,
        miles: 88_000,
        taxes: 24.9,
        stopAirports: ["FRA"],
        operatingAirlines: ["United", "Lufthansa"],
      },
      {
        flightNumbers: ["UA 110"],
        departs: "18:05",
        arrives: "06:20",
        arrivesNextDay: true,
        cabin: "premium_economy",
        awardLabel: SAVER,
        miles: 45_000,
      },
      {
        flightNumbers: ["UA 110"],
        departs: "18:05",
        arrives: "06:20",
        arrivesNextDay: true,
        cabin: "economy",
        awardLabel: SAVER,
        miles: 30_000,
      },
    ],
  },
  {
    tripType: "one_way",
    legs: [{ origin: "ORD", destination: "DEN", daysAhead: 9, cabin: "economy" }],
    passengers: 1,
    searchedBy: MIRA_EMAIL,
    minutesAgo: 3 * MINUTES_PER_HOUR,
    options: [
      {
        flightNumbers: ["UA 1234"],
        departs: "07:00",
        arrives: "08:35",
        arrivesNextDay: false,
        cabin: "economy",
        awardLabel: null,
        miles: 30_000,
      },
      {
        flightNumbers: ["UA 2051"],
        departs: "12:15",
        arrives: "13:52",
        arrivesNextDay: false,
        cabin: "economy",
        awardLabel: SAVER,
        miles: 12_500,
      },
      {
        flightNumbers: ["UA 617"],
        departs: "17:40",
        arrives: "19:18",
        arrivesNextDay: false,
        cabin: "first",
        awardLabel: null,
        miles: 42_000,
      },
    ],
  },
  {
    tripType: "multi_city",
    legs: [
      { origin: "IAD", destination: "FRA", daysAhead: 30, cabin: "premium_economy" },
      { origin: "FRA", destination: "ATH", daysAhead: 34, cabin: "economy" },
      { origin: "ATH", destination: "IAD", daysAhead: 41, cabin: "premium_economy" },
    ],
    passengers: 1,
    searchedBy: OWNER_EMAIL,
    minutesAgo: 26 * MINUTES_PER_HOUR,
    options: [
      {
        flightNumbers: ["UA 989"],
        departs: "17:25",
        arrives: "07:20",
        arrivesNextDay: true,
        cabin: "premium_economy",
        awardLabel: null,
        miles: 70_000,
      },
      {
        flightNumbers: ["LH 419"],
        departs: "18:20",
        arrives: "08:10",
        arrivesNextDay: true,
        cabin: "premium_economy",
        awardLabel: SAVER,
        miles: 55_000,
        taxes: 31.2,
        operatingAirlines: ["Lufthansa"],
      },
    ],
  },
  {
    // Two days old on purpose: the board marks these rows as stale.
    tripType: "one_way",
    legs: [{ origin: "SFO", destination: "NRT", daysAhead: 45, cabin: "business" }],
    passengers: 2,
    searchedBy: SAM_EMAIL,
    minutesAgo: 48 * MINUTES_PER_HOUR,
    options: [
      {
        flightNumbers: ["UA 837"],
        departs: "11:10",
        arrives: "15:25",
        arrivesNextDay: true,
        cabin: "business",
        awardLabel: SAVER,
        miles: 110_000,
        seatsLeft: 4,
      },
      {
        flightNumbers: ["NH 107"],
        departs: "12:55",
        arrives: "17:05",
        arrivesNextDay: true,
        cabin: "business",
        awardLabel: SAVER,
        miles: 121_000,
        operatingAirlines: ["ANA"],
      },
      {
        flightNumbers: ["UA 837"],
        departs: "11:10",
        arrives: "15:25",
        arrivesNextDay: true,
        cabin: "economy",
        awardLabel: null,
        miles: 52_500,
      },
    ],
  },
];

function userIdByEmail(users: readonly User[], email: string): Id {
  const user = users.find((candidate) => candidate.email === email);
  // Only a typo in the seed data above can cause this.
  if (user === undefined) throw new Error(`Seed data names an unknown user: ${email}`);
  return user.id;
}

/** Builds the starting searches and their saved options, all for one airline. */
export function buildSeedSearches(
  now: Date,
  newId: () => Id,
  users: readonly User[],
  airlineId: Id,
): { searches: Search[]; options: SavedOption[] } {
  const searches: Search[] = [];
  const options: SavedOption[] = [];

  for (const seed of SEED_SEARCHES) {
    const userId = userIdByEmail(users, seed.searchedBy);
    const searchedAt = minutesAgo(now, seed.minutesAgo);
    const legs: TripLeg[] = seed.legs.map((leg) => ({
      origin: leg.origin,
      destination: leg.destination,
      date: calendarDayAhead(now, leg.daysAhead),
      cabin: leg.cabin,
    }));
    const [firstLeg] = legs;
    const flightDay = firstLeg.date;

    const search: Search = {
      id: newId(),
      userId,
      airlineId,
      createdAt: searchedAt,
      tripType: seed.tripType,
      legs,
      passengers: seed.passengers,
    };
    searches.push(search);

    for (const option of seed.options) {
      const stopAirports = option.stopAirports ?? [];
      const arrivalDay = option.arrivesNextDay ? dayAfter(flightDay) : flightDay;
      options.push({
        id: newId(),
        searchId: search.id,
        airlineId,
        // The options were read from the airline page right after the search.
        seenAt: searchedAt,
        seenBy: userId,
        origin: firstLeg.origin,
        destination: firstLeg.destination,
        departsAt: atTime(flightDay, option.departs),
        arrivesAt: atTime(arrivalDay, option.arrives),
        stops: stopAirports.length,
        stopAirports,
        flightNumbers: option.flightNumbers,
        operatingAirlines: option.operatingAirlines ?? ["United"],
        cabin: option.cabin,
        awardLabel: option.awardLabel,
        miles: option.miles,
        taxes: option.taxes ?? US_TAXES,
        taxesCurrency: "USD",
        seatsLeft: option.seatsLeft ?? null,
      });
    }
  }

  return { searches, options };
}
