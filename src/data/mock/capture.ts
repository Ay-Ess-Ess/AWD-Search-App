/**
 * Invents the award options the reader "reads" from an airline's
 * results page in the demo. The options are made up, but they follow the
 * patterns of a real page and are always the same for the same search.
 */
import {
  CABINS,
  type AirportCode,
  type AwardOption,
  type Cabin,
  type FlightSegment,
  type Search,
  type TripLeg,
} from "@/core/types";
import { addMinutes, atTime } from "./dates";
import { createDice, type Dice } from "./dice";

/** How an airline's results page looks. Only airlines with a connector have a profile. */
interface CaptureProfile {
  airlineName: string;
  flightPrefix: string;
  /** Airports where this airline's connecting trips change planes. */
  hubs: readonly AirportCode[];
  /** Partner airlines that fly one leg of some connecting trips. */
  partners: ReadonlyArray<{ flightPrefix: string; name: string }>;
  /** The label on cheaper awards. Standard awards carry no label. */
  saverLabel: string;
  taxes: number;
}

const PROFILES: Readonly<Record<string, CaptureProfile>> = {
  united: {
    airlineName: "United",
    flightPrefix: "UA",
    hubs: ["EWR", "ORD", "DEN", "IAH", "IAD", "SFO", "LAX"],
    partners: [
      { flightPrefix: "LH", name: "Lufthansa" },
      { flightPrefix: "NH", name: "ANA" },
      { flightPrefix: "AC", name: "Air Canada" },
    ],
    saverLabel: "Saver Award",
    taxes: 5.6,
  },
  qatar: {
    airlineName: "Qatar Airways",
    flightPrefix: "QR",
    hubs: ["DOH"],
    partners: [
      { flightPrefix: "BA", name: "British Airways" },
      { flightPrefix: "AY", name: "Finnair" },
      { flightPrefix: "QF", name: "Qantas" },
    ],
    // Qatar markets reduced-rate awards as "Privilege Deals".
    saverLabel: "Privilege Deal",
    taxes: 89,
  },
};

/** True when the demo can pretend to read this airline's results page. */
export function canSimulateCapture(airlineCode: string): boolean {
  // Not `in`: that would also say yes to names every object has, such as "toString".
  return Object.hasOwn(PROFILES, airlineCode);
}

/** Sensible miles per passenger in each cabin. Saver awards use the lower half. */
const MILES_RANGE: Record<Cabin, { lowest: number; highest: number }> = {
  economy: { lowest: 12_500, highest: 45_000 },
  premium_economy: { lowest: 35_000, highest: 75_000 },
  business: { lowest: 60_000, highest: 160_000 },
  first: { lowest: 90_000, highest: 200_000 },
};

/** Airlines price awards in round numbers of miles. */
const MILES_STEP = 500;

const FEWEST_OPTIONS = 4;
const MOST_OPTIONS = 6;

/** The first options are in the cabin that was searched; later ones show other cabins too. */
const OPTIONS_IN_SEARCHED_CABIN = 3;

function pick<Item>(dice: Dice, items: readonly Item[]): Item {
  return items[dice.roll(items.length)];
}

function milesFor(dice: Dice, cabin: Cabin, isSaver: boolean): number {
  const { lowest, highest } = MILES_RANGE[cabin];
  const middle = (lowest + highest) / 2;
  const from = isSaver ? lowest : middle;
  const stepsInHalf = Math.floor((middle - lowest) / MILES_STEP);
  return Math.round(from / MILES_STEP) * MILES_STEP + dice.roll(stepsInHalf + 1) * MILES_STEP;
}

function flightNumber(dice: Dice, prefix: string): string {
  return `${prefix} ${100 + dice.roll(1900)}`;
}

/** Aircraft the demo flies, as a code and the name United shows beside it. */
const EQUIPMENT: readonly { code: string; name: string }[] = [
  { code: "739", name: "Boeing 737-900" },
  { code: "788", name: "Boeing 787-8 Dreamliner" },
  { code: "77W", name: "Boeing 777-300ER" },
  { code: "321", name: "Airbus A321neo" },
  { code: "223", name: "Airbus A220-300" },
];

/** A plausible award booking class (RBD) for each cabin. */
const AWARD_CLASS: Record<Cabin, string> = {
  economy: "X",
  premium_economy: "O",
  business: "I",
  first: "O",
};

/** Splits a "UA 110" label into its carrier and number. */
function splitFlight(label: string): { carrier: string; number: string } {
  const [carrier = "UA", number = ""] = label.split(" ");
  return { carrier, number };
}

/** Every third option connects through a hub, so each capture has at least one such trip. */
function hasOneStop(index: number): boolean {
  return index % 3 === 2;
}

/** Splits a route into its flown segments, with times, aircraft and award class. */
function buildSegments(
  dice: Dice,
  leg: TripLeg,
  cabin: Cabin,
  departsAt: string,
  arrivesAt: string,
  travelMinutes: number,
  stopAirports: readonly AirportCode[],
  flightNumbers: readonly string[],
): FlightSegment[] {
  const bookingClass = AWARD_CLASS[cabin];
  const first = splitFlight(flightNumbers[0]);
  if (stopAirports.length === 0) {
    const aircraft = pick(dice, EQUIPMENT);
    return [
      {
        carrier: first.carrier,
        flightNumber: first.number,
        bookingClass,
        origin: leg.origin,
        destination: leg.destination,
        departsAt,
        arrivesAt,
        equipment: aircraft.code,
        equipmentName: aircraft.name,
        travelMinutes,
      },
    ];
  }

  const stop = stopAirports[0];
  const layover = 55 + 5 * dice.roll(12);
  const air = Math.max(90, travelMinutes - layover);
  const airFirst = Math.max(45, Math.round(air / 2));
  const airSecond = Math.max(45, air - airFirst);
  const reachStop = addMinutes(departsAt, airFirst);
  const leaveStop = addMinutes(reachStop, layover);
  const second = splitFlight(flightNumbers[1] ?? flightNumbers[0]);
  const aircraftOne = pick(dice, EQUIPMENT);
  const aircraftTwo = pick(dice, EQUIPMENT);
  return [
    {
      carrier: first.carrier,
      flightNumber: first.number,
      bookingClass,
      origin: leg.origin,
      destination: stop,
      departsAt,
      arrivesAt: reachStop,
      equipment: aircraftOne.code,
      equipmentName: aircraftOne.name,
      travelMinutes: airFirst,
    },
    {
      carrier: second.carrier,
      flightNumber: second.number,
      bookingClass,
      origin: stop,
      destination: leg.destination,
      departsAt: leaveStop,
      arrivesAt,
      equipment: aircraftTwo.code,
      equipmentName: aircraftTwo.name,
      travelMinutes: airSecond,
    },
  ];
}

function buildOption(
  leg: TripLeg,
  profile: CaptureProfile,
  dice: Dice,
  index: number,
  nonstopMinutes: number,
): AwardOption {
  const cabin = index < OPTIONS_IN_SEARCHED_CABIN ? leg.cabin : pick(dice, CABINS);
  const isSaver = dice.roll(2) === 0;

  const departureHour = 6 + dice.roll(16);
  const departureMinute = 5 * dice.roll(12);
  const departure = `${String(departureHour).padStart(2, "0")}:${String(departureMinute).padStart(2, "0")}`;
  const departsAt = atTime(leg.date, departure);

  const flightNumbers = [flightNumber(dice, profile.flightPrefix)];
  const operatingAirlines = [profile.airlineName];
  const stopAirports: AirportCode[] = [];
  let travelMinutes = nonstopMinutes + 5 * dice.roll(5);

  // A hub that is the origin or the destination cannot be a stop on the way.
  const possibleHubs = profile.hubs.filter((hub) => hub !== leg.origin && hub !== leg.destination);
  if (hasOneStop(index) && possibleHubs.length > 0) {
    const partner = pick(dice, profile.partners);
    stopAirports.push(pick(dice, possibleHubs));
    flightNumbers.push(flightNumber(dice, partner.flightPrefix));
    operatingAirlines.push(partner.name);
    // The detour and the wait at the hub add two to four hours.
    travelMinutes += 120 + 5 * dice.roll(25);
  }

  const arrivesAt = addMinutes(departsAt, travelMinutes);
  const miles = milesFor(dice, cabin, isSaver);
  const segments = buildSegments(
    dice,
    leg,
    cabin,
    departsAt,
    arrivesAt,
    travelMinutes,
    stopAirports,
    flightNumbers,
  );

  // Economy and premium awards now and then carry a cheaper "members pay" promo.
  const wantsPromo = (cabin === "economy" || cabin === "premium_economy") && dice.roll(3) === 0;
  const memberMiles = wantsPromo
    ? Math.max(MILES_STEP, Math.round((miles * 0.88) / MILES_STEP) * MILES_STEP)
    : miles;
  const promo =
    memberMiles < miles
      ? { memberMiles, promoSavingsPercent: Math.round(((miles - memberMiles) / miles) * 100) }
      : {};

  return {
    origin: leg.origin,
    destination: leg.destination,
    departsAt,
    arrivesAt,
    stops: stopAirports.length,
    stopAirports,
    flightNumbers,
    operatingAirlines,
    cabin,
    awardLabel: isSaver ? profile.saverLabel : null,
    miles,
    ...promo,
    taxes: profile.taxes,
    taxesCurrency: "USD",
    // Airlines show "seats left" only now and then, when few remain.
    seatsLeft: dice.roll(4) === 0 ? 1 + dice.roll(8) : null,
    segments,
  };
}

/**
 * The options "found" on the results page of one flight: four to six,
 * decided only by `seed`.
 */
function optionsForLeg(leg: TripLeg, profile: CaptureProfile, seed: string): AwardOption[] {
  const dice = createDice(seed);
  const count = FEWEST_OPTIONS + dice.roll(MOST_OPTIONS - FEWEST_OPTIONS + 1);
  // One flight time for the whole route (2 to 11 hours), so the options of a flight agree.
  const nonstopMinutes = 120 + 15 * dice.roll(37);

  const options: AwardOption[] = [];
  for (let index = 0; index < count; index += 1) {
    options.push(buildOption(leg, profile, dice, index, nonstopMinutes));
  }
  return options;
}

/**
 * The options "found" for a search: four to six for each flight of the trip,
 * decided only by the search id. Returns an empty list for an airline that
 * has no connector yet.
 */
export function simulateCapturedOptions(search: Search, airlineCode: string): AwardOption[] {
  if (!canSimulateCapture(airlineCode)) return [];
  const profile = PROFILES[airlineCode];

  // The first flight uses the search id alone, so a one-way search finds the
  // same options it always has.
  return search.legs.flatMap((leg, index) =>
    optionsForLeg(leg, profile, index === 0 ? search.id : `${search.id}:${index}`),
  );
}
