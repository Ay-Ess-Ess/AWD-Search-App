import { describe, expect, it } from "vitest";
import { isQatarFlightAnswer, qatarLocalTime, readQatarAnswers } from "./qatar-results";

/**
 * These fixtures match Qatar's real shapes, confirmed against captures
 * (src/core/airlines/qatar-results.ts). Cash and award come from two endpoints
 * with the same shape; the reader keeps only AWARD fares (price in Avios) and
 * skips cash fares. An award price is `{ base, currencyCode: "AVIOS" }` with no
 * taxes (Qatar shows those only after a fare is picked), so taxes read as 0.
 */

/** An award answer: price quoted in Avios (`base`), with no taxes on the list. */
const awardAnswer = {
  flightOffers: [
    {
      origin: { iataCode: "DOH" },
      destination: { iataCode: "LHR" },
      duration: 18600,
      numberOfStops: 0,
      segments: [
        {
          flightNumber: "QR007",
          vehicle: { code: "77W", name: "Boeing 777-300ER" },
          departure: { origin: { iataCode: "DOH" }, dateTime: "2026-12-01T02:05:00" },
          arrival: { destination: { iataCode: "LHR" }, dateTime: "2026-12-01T07:15:00" },
          duration: 18600,
          operatingAirlineName: "Qatar Airways",
        },
      ],
      fareOffers: [
        {
          price: { base: 120000, currencyCode: "AVIOS" },
          cabinType: "BUSINESS",
          availableSeats: 4,
        },
        {
          // Avios price but a cabin the reader cannot place: left out, not guessed.
          price: { base: 40000, currencyCode: "AVIOS" },
          cabinType: "LOUNGE_ONLY",
          availableSeats: 9,
        },
      ],
    },
  ],
  currencies: [{ code: "QAR", local: true }, { code: "USD" }],
};

/** A cash answer: the same shape but the price is money (QAR), not Avios. */
const cashAnswer = {
  flightOffers: [
    {
      origin: { iataCode: "DOH" },
      destination: { iataCode: "LHR" },
      duration: 31200,
      numberOfStops: 0,
      segments: [
        {
          flightNumber: "QR5943",
          vehicle: { code: "777", name: "Boeing 777-200/300" },
          departure: { origin: { iataCode: "DOH" }, dateTime: "2026-12-27T01:45:00" },
          arrival: { destination: { iataCode: "LHR" }, dateTime: "2026-12-27T07:25:00" },
          duration: 31200,
          operatingAirlineName: "British Airways",
        },
      ],
      fareOffers: [
        {
          price: { base: 1580, total: 2080, currencyCode: "QAR" },
          totalYqYrTax: { amount: 360, currencyCode: "QAR" },
          cabinType: "ECONOMY",
          fareFamilyCode: "ECONOMY_CLASSIC",
          availableSeats: 9,
        },
      ],
    },
  ],
  currencies: [{ code: "QAR", local: true }, { code: "USD" }],
};

describe("readQatarAnswers", () => {
  it("reads an award fare (Avios, no list taxes) and leaves out an unreadable one", () => {
    const reading = readQatarAnswers([awardAnswer]);
    expect(reading.recognized).toBe(true);
    expect(reading.flightCount).toBe(1);
    expect(reading.productCount).toBe(2);
    expect(reading.options).toHaveLength(1);
    expect(reading.firstUnread).not.toBeNull();

    const [option] = reading.options;
    expect(option).toMatchObject({
      origin: "DOH",
      destination: "LHR",
      departsAt: "2026-12-01T02:05",
      arrivesAt: "2026-12-01T07:15",
      stops: 0,
      cabin: "business",
      miles: 120000,
      taxes: 0,
      seatsLeft: 4,
      awardLabel: null,
      flightNumbers: ["QR 007"],
      operatingAirlines: ["Qatar Airways"],
    });
    expect(option.segments?.[0]).toMatchObject({
      carrier: "QR",
      flightNumber: "007",
      equipment: "77W",
      equipmentName: "Boeing 777-300ER",
      travelMinutes: 310,
    });
  });

  it("recognises a cash answer but reads no award options from it", () => {
    const reading = readQatarAnswers([cashAnswer]);
    expect(reading.recognized).toBe(true);
    expect(reading.flightCount).toBe(1);
    expect(reading.productCount).toBe(0);
    expect(reading.options).toEqual([]);
  });

  it("recognises nothing in answers that are not Qatar's flight list", () => {
    const reading = readQatarAnswers([{ foo: "bar" }, 42, null]);
    expect(reading.recognized).toBe(false);
    expect(reading.options).toEqual([]);
    expect(isQatarFlightAnswer({ foo: "bar" })).toBe(false);
    expect(isQatarFlightAnswer(awardAnswer)).toBe(true);
    expect(isQatarFlightAnswer(cashAnswer)).toBe(true);
  });
});

describe("qatarLocalTime", () => {
  it("keeps the local wall-clock time, dropping seconds and any zone", () => {
    expect(qatarLocalTime("2026-12-13T06:00:00")).toBe("2026-12-13T06:00");
    expect(qatarLocalTime("2026-12-13 06:00")).toBe("2026-12-13T06:00");
    expect(qatarLocalTime("tomorrow")).toBeNull();
    expect(qatarLocalTime(null)).toBeNull();
  });
});
