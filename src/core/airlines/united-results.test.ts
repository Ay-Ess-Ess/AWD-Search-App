import { describe, expect, it } from "vitest";
import { isUnitedFlightAnswer, readUnitedAnswers, unitedLocalTime } from "./united-results";

/*
 * A hand-made answer in the shape public code confirms (data.Trips[].Flights[]
 * with Products[].Prices[]). The award details (MILES, Tax, Connections,
 * ProductType) are the expected form, not a real capture: replace this with
 * a real answer once `npm run united:read` has read one.
 */
function price(amount: number, currency: string, pricingType: string) {
  return { Amount: amount, Currency: currency, PricingType: pricingType };
}

const nonstop = {
  Origin: "SFO",
  Destination: "EWR",
  DepartDateTime: "2026-12-13 06:00",
  DestinationDateTime: "2026-12-13 14:35",
  MarketingCarrier: "UA",
  FlightNumber: "1234",
  OperatingCarrierDescription: "United Airlines",
  Products: [
    {
      ProductType: "MIN-ECONOMY-SURP-OR-DISP",
      Description: "United Economy (lowest)",
      BookingCount: 4,
      Prices: [price(12_500, "MILES", "Award"), price(5.6, "USD", "Tax")],
    },
    {
      ProductType: "BUSINESS-UNRESTRICTED",
      Prices: [price(80_000, "MILES", "Award"), price(5.6, "USD", "Tax")],
    },
    // Sold out: no prices.
    { ProductType: "MIN-BUSINESS-SURP-OR-DISP", Prices: [] },
  ],
};

const connecting = {
  Origin: "SFO",
  Destination: "ORD",
  DepartDateTime: "2026-12-13T09:10:00",
  DestinationDateTime: "2026-12-13T15:20:00",
  MarketingCarrier: "UA",
  FlightNumber: "500",
  Connections: [
    {
      Origin: "ORD",
      Destination: "EWR",
      DepartDateTime: "2026-12-13T16:30:00",
      DestinationDateTime: "2026-12-13T19:45:00",
      MarketingCarrier: "UA",
      FlightNumber: "2201",
      OperatingCarrierDescription: "Republic Airways",
    },
  ],
  Products: [
    {
      ProductType: "ECONOMY-UNRESTRICTED",
      Prices: [price(22_500, "MILES", "Award"), price(5.6, "USD", "TaxesAndFees")],
    },
  ],
};

const answer = { data: { Trips: [{ Origin: "SFO", Flights: [nonstop, connecting] }] } };

describe("readUnitedAnswers", () => {
  it("reads one option per flight and fare column with a miles price", () => {
    const reading = readUnitedAnswers([answer]);
    expect(reading.recognized).toBe(true);
    expect(reading.flightCount).toBe(2);
    expect(reading.productCount).toBe(3);
    expect(reading.options).toHaveLength(3);
  });

  it("reads a nonstop saver fare", () => {
    const [saver] = readUnitedAnswers([answer]).options;
    expect(saver).toEqual({
      origin: "SFO",
      destination: "EWR",
      departsAt: "2026-12-13T06:00",
      arrivesAt: "2026-12-13T14:35",
      stops: 0,
      stopAirports: [],
      flightNumbers: ["UA 1234"],
      operatingAirlines: ["United Airlines"],
      cabin: "economy",
      awardLabel: "Saver Award",
      miles: 12_500,
      taxes: 5.6,
      taxesCurrency: "USD",
      seatsLeft: 4,
      segments: [
        {
          carrier: "UA",
          flightNumber: "1234",
          bookingClass: null,
          origin: "SFO",
          destination: "EWR",
          departsAt: "2026-12-13T06:00",
          arrivesAt: "2026-12-13T14:35",
          equipment: null,
          equipmentName: null,
          travelMinutes: null,
        },
      ],
    });
  });

  it("reads a connecting flight from its first segment to its last", () => {
    const option = readUnitedAnswers([answer]).options.find((item) => item.stops === 1);
    expect(option).toMatchObject({
      origin: "SFO",
      destination: "EWR",
      departsAt: "2026-12-13T09:10",
      arrivesAt: "2026-12-13T19:45",
      stopAirports: ["ORD"],
      flightNumbers: ["UA 500", "UA 2201"],
      operatingAirlines: ["UA", "Republic Airways"],
      cabin: "economy",
      awardLabel: null,
      miles: 22_500,
      seatsLeft: null,
    });
  });

  it("keeps each flight segment in order for the itinerary view", () => {
    const option = readUnitedAnswers([answer]).options.find((item) => item.stops === 1);
    expect(option?.segments).toEqual([
      {
        carrier: "UA",
        flightNumber: "500",
        bookingClass: null,
        origin: "SFO",
        destination: "ORD",
        departsAt: "2026-12-13T09:10",
        arrivesAt: "2026-12-13T15:20",
        equipment: null,
        equipmentName: null,
        travelMinutes: null,
      },
      {
        carrier: "UA",
        flightNumber: "2201",
        bookingClass: null,
        origin: "ORD",
        destination: "EWR",
        departsAt: "2026-12-13T16:30",
        arrivesAt: "2026-12-13T19:45",
        equipment: null,
        equipmentName: null,
        travelMinutes: null,
      },
    ]);
  });

  it("reads the award booking class, equipment and flight time onto each segment", () => {
    const flight = {
      Origin: "SFO",
      Destination: "EWR",
      DepartDateTime: "2026-12-13 06:00",
      DestinationDateTime: "2026-12-13 14:35",
      MarketingCarrier: "UA",
      FlightNumber: "1234",
      TravelMinutes: 335,
      EquipmentDisclosures: { EquipmentType: "789", EquipmentDescription: "Boeing 787-9 Dreamliner" },
      Products: [
        {
          ProductType: "ECONOMY-UNRESTRICTED",
          BookingCode: "XN",
          Prices: [price(30_000, "MILES", "Award"), price(5.6, "USD", "Tax")],
        },
      ],
    };
    const [option] = readUnitedAnswers([{ data: { Trips: [{ Flights: [flight] }] } }]).options;
    expect(option.segments?.[0]).toMatchObject({
      bookingClass: "XN",
      equipment: "789",
      equipmentName: "Boeing 787-9 Dreamliner",
      travelMinutes: 335,
    });
  });

  it("reads a members-pay promo only when it is a real discount", () => {
    const withPromo = (member: number) => ({
      data: {
        Trips: [
          {
            Flights: [
              {
                Origin: "SFO",
                Destination: "EWR",
                DepartDateTime: "2026-12-13 06:00",
                DestinationDateTime: "2026-12-13 14:35",
                MarketingCarrier: "UA",
                FlightNumber: "1234",
                Products: [
                  {
                    ProductType: "ECONOMY-UNRESTRICTED",
                    Context: { StrikeThroughPricing: { MemberPricing: member } },
                    Prices: [price(34_900, "MILES", "Award"), price(5.6, "USD", "Tax")],
                  },
                ],
              },
            ],
          },
        ],
      },
    });
    // A lower member price is a promo, with the percent saved.
    const [promo] = readUnitedAnswers([withPromo(31_400)]).options;
    expect(promo.memberMiles).toBe(31_400);
    expect(promo.promoSavingsPercent).toBe(10);
    // A member price that is not lower is no promo.
    const [plain] = readUnitedAnswers([withPromo(34_900)]).options;
    expect(plain.memberMiles).toBeUndefined();
    expect(plain.promoSavingsPercent).toBeUndefined();
  });

  it("sorts by departure, then by miles", () => {
    const options = readUnitedAnswers([answer]).options;
    expect(options.map((option) => option.miles)).toEqual([12_500, 80_000, 22_500]);
  });

  it("leaves out a fare whose taxes it cannot find, instead of pricing it too low", () => {
    const withoutTax = {
      ...connecting,
      Products: [
        { ProductType: "ECONOMY-UNRESTRICTED", Prices: [price(22_500, "MILES", "Award")] },
      ],
    };
    const noTax = { data: { Trips: [{ Flights: [nonstop, withoutTax] }] } };
    const reading = readUnitedAnswers([noTax]);
    expect(reading.productCount).toBe(3);
    expect(reading.options).toHaveLength(2);
    expect(reading.firstUnread).toBe(withoutTax.Products[0]);
  });

  it("does not repeat an option United sent twice", () => {
    expect(readUnitedAnswers([answer, answer]).options).toHaveLength(3);
  });

  it("reports an answer without flights as not recognized", () => {
    const reading = readUnitedAnswers([{ data: { Messages: [] } }, null, "text", 3]);
    expect(reading).toEqual({
      recognized: false,
      flightCount: 0,
      productCount: 0,
      options: [],
      firstUnread: null,
    });
  });

  it("recognizes a day without flights as an empty result", () => {
    const reading = readUnitedAnswers([{ data: { Trips: [{ Flights: [] }] } }]);
    expect(reading.recognized).toBe(true);
    expect(reading.options).toEqual([]);
  });
});

describe("isUnitedFlightAnswer", () => {
  it("knows United's flight list from other answers", () => {
    expect(isUnitedFlightAnswer(answer)).toBe(true);
    expect(isUnitedFlightAnswer({ Trips: [{ Flights: [] }] })).toBe(true);
    expect(isUnitedFlightAnswer({ data: { Trips: "none" } })).toBe(false);
    expect(isUnitedFlightAnswer([])).toBe(false);
  });
});

describe("unitedLocalTime", () => {
  it("turns United's time formats into a wall-clock time", () => {
    expect(unitedLocalTime("2026-12-13 06:00")).toBe("2026-12-13T06:00");
    expect(unitedLocalTime("2026-12-13T06:00:00")).toBe("2026-12-13T06:00");
    expect(unitedLocalTime("12/3/2026 6:05")).toBe("2026-12-03T06:05");
    expect(unitedLocalTime("tomorrow")).toBeNull();
    expect(unitedLocalTime(null)).toBeNull();
  });
});
