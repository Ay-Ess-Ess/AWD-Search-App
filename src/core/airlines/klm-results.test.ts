import { describe, expect, it } from "vitest";
import { isKlmFlightAnswer, klmLocalTime, readKlmAnswers } from "./klm-results";

/**
 * These fixtures match KLM's real shapes, confirmed against a signed-in capture
 * (src/core/airlines/klm-results.ts). Award itineraries sit in
 * `data.availableOffers.offerItineraries[]`; each cabin's price is in `upsellCabinProducts[].connections[0]`
 * with miles in a MILES `price` and cash taxes in a `tax`. A sold-out cabin still
 * appears but with an empty `price` (amount null) and is skipped quietly.
 */

/** One cabin product (`upsellCabinProducts[]`) at a given price, or sold out. */
function cabinProduct(
  cabinClass: string,
  cabinClassTitle: string,
  offer: { miles: number; tax: number; seats: number; passengers?: number } | null,
) {
  const connection =
    offer === null
      ? { cabinClass, cabinClassTitle, price: { amount: null, currencyCode: null } }
      : {
          cabinClass,
          cabinClassTitle,
          price: { amount: offer.miles, currencyCode: "MILES" },
          tax: { amount: offer.tax, currencyCode: "USD" },
          numberOfSeatsAvailable: offer.seats,
          passengerCount: offer.passengers ?? 1,
          isPromo: false,
          promoTitle: null,
        };
  return { connections: [connection] };
}

function segment(
  carrier: string,
  number: string,
  from: string,
  to: string,
  departs: string,
  arrives: string,
  operatingName: string,
) {
  return {
    origin: { code: from, city: { name: from } },
    destination: { code: to, city: { name: to } },
    departureDateTime: departs,
    arrivalDateTime: arrives,
    duration: 600,
    equipmentName: "Boeing 777-300",
    marketingFlight: {
      carrier: { code: carrier },
      number,
      operatingFlight: { carrier: { code: carrier, name: operatingName } },
    },
  };
}

/** A JFK→JED→CAI itinerary on Saudia: Economy and Business offered, Premium sold out. */
const connectingItinerary = {
  activeConnection: {
    segments: [
      segment("SV", "0020", "JFK", "JED", "2027-02-15T11:00:00", "2027-02-16T06:35:00", "Saudi Arabian Airlines"),
      segment("SV", "0301", "JED", "CAI", "2027-02-16T09:05:00", "2027-02-16T10:25:00", "Saudi Arabian Airlines"),
    ],
  },
  upsellCabinProducts: [
    cabinProduct("ECONOMY", "Economy", { miles: 57000, tax: 148.75, seats: 3 }),
    cabinProduct("PREMIUM", "Premium Comfort", null),
    cabinProduct("BUSINESS", "Business", { miles: 125500, tax: 258.75, seats: 1 }),
  ],
};

function answer(...itineraries: unknown[]) {
  return { data: { availableOffers: { offerItineraries: itineraries } } };
}

describe("isKlmFlightAnswer", () => {
  it("recognizes an availableOffers answer", () => {
    expect(isKlmFlightAnswer(answer(connectingItinerary))).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isKlmFlightAnswer({ data: { stations: [] } })).toBe(false);
    expect(isKlmFlightAnswer({ data: { availableOffers: {} } })).toBe(false);
    expect(isKlmFlightAnswer(null)).toBe(false);
    expect(isKlmFlightAnswer("offerItineraries")).toBe(false);
  });
});

describe("readKlmAnswers", () => {
  it("reads the offered cabins and skips the sold-out one", () => {
    const reading = readKlmAnswers([answer(connectingItinerary)]);
    expect(reading.recognized).toBe(true);
    expect(reading.flightCount).toBe(1);
    // Economy + Business are offered; Premium is sold out (no price) and skipped.
    expect(reading.productCount).toBe(2);
    expect(reading.options).toHaveLength(2);
    expect(reading.firstUnread).toBeNull();
    expect(reading.options.map((option) => option.cabin)).toEqual(["economy", "business"]);
  });

  it("reads the whole route of a connecting award", () => {
    const [economy] = readKlmAnswers([answer(connectingItinerary)]).options;
    expect(economy).toMatchObject({
      origin: "JFK",
      destination: "CAI",
      departsAt: "2027-02-15T11:00",
      arrivesAt: "2027-02-16T10:25",
      stops: 1,
      stopAirports: ["JED"],
      flightNumbers: ["SV 20", "SV 301"],
      operatingAirlines: ["Saudi Arabian Airlines"],
      cabin: "economy",
      miles: 57000,
      taxes: 148.75,
      taxesCurrency: "USD",
      seatsLeft: 3,
      awardLabel: null,
    });
    expect(economy.segments).toHaveLength(2);
    expect(economy.segments?.[0]).toMatchObject({
      carrier: "SV",
      flightNumber: "20",
      origin: "JFK",
      destination: "JED",
      bookingClass: null,
      equipmentName: "Boeing 777-300",
    });
  });

  it("divides a party price down to one passenger", () => {
    const twoPax = {
      activeConnection: {
        segments: [
          segment("AF", "0007", "JFK", "CDG", "2027-02-15T21:30:00", "2027-02-16T10:50:00", "Air France"),
        ],
      },
      upsellCabinProducts: [
        cabinProduct("ECONOMY", "Economy", { miles: 70000, tax: 464.18, seats: 5, passengers: 2 }),
      ],
    };
    const [option] = readKlmAnswers([answer(twoPax)]).options;
    expect(option.miles).toBe(35000);
    expect(option.taxes).toBe(232.09);
    expect(option.stops).toBe(0);
    expect(option.stopAirports).toEqual([]);
  });

  it("leaves out an offered fare whose taxes cannot be read", () => {
    const noTax = {
      activeConnection: {
        segments: [
          segment("KL", "0641", "AMS", "JFK", "2027-03-01T10:00:00", "2027-03-01T12:30:00", "KLM"),
        ],
      },
      upsellCabinProducts: [
        // Offered (has a miles price) but the tax is missing: must be left out,
        // not shown with a too-low cash price.
        { connections: [{ cabinClass: "ECONOMY", cabinClassTitle: "Economy", price: { amount: 30000, currencyCode: "MILES" }, numberOfSeatsAvailable: 4 }] },
      ],
    };
    const reading = readKlmAnswers([answer(noTax)]);
    expect(reading.productCount).toBe(1);
    expect(reading.options).toHaveLength(0);
    expect(reading.firstUnread).not.toBeNull();
  });

  it("does not throw on odd input", () => {
    expect(readKlmAnswers([null, 42, {}, { data: {} }]).recognized).toBe(false);
    expect(readKlmAnswers([]).options).toEqual([]);
  });
});

describe("klmLocalTime", () => {
  it("keeps the local wall-clock time", () => {
    expect(klmLocalTime("2027-02-15T11:00:00")).toBe("2027-02-15T11:00");
    expect(klmLocalTime("2027-02-15 11:00")).toBe("2027-02-15T11:00");
    expect(klmLocalTime("tomorrow")).toBeNull();
    expect(klmLocalTime(null)).toBeNull();
  });
});
