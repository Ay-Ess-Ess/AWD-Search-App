import { describe, expect, it } from "vitest";
import type { CashPrice } from "@/core/pricing";
import type { AwardOption, FlightSegment } from "@/core/types";
import {
  airlineOptions,
  anyPromo,
  applyFilters,
  countByCabin,
  defaultFilters,
  durationBounds,
  layoverBounds,
  lowestCash,
  maxStopsBound,
  optionLayovers,
  optionTotalMinutes,
  type PricedOption,
} from "./option-filters";

function option(overrides: Partial<AwardOption>): AwardOption {
  return {
    origin: "SFO",
    destination: "EWR",
    departsAt: "2026-12-10T08:00",
    arrivesAt: "2026-12-10T16:30",
    stops: 0,
    stopAirports: [],
    flightNumbers: ["UA 1"],
    operatingAirlines: ["United"],
    cabin: "economy",
    awardLabel: null,
    miles: 20_000,
    taxes: 5.6,
    taxesCurrency: "USD",
    seatsLeft: null,
    ...overrides,
  };
}

function seg(overrides: Partial<FlightSegment>): FlightSegment {
  return {
    carrier: "UA",
    flightNumber: "1",
    bookingClass: "X",
    origin: "SFO",
    destination: "EWR",
    departsAt: "2026-12-10T08:00",
    arrivesAt: "2026-12-10T16:30",
    equipment: null,
    equipmentName: null,
    travelMinutes: 330,
    ...overrides,
  };
}

function priced(overrides: Partial<AwardOption>, total: number | null): PricedOption {
  const price = (
    total === null
      ? { status: "no_rule" }
      : { status: "priced", total, perPassenger: total, currency: "USD", taxesLeftOut: null }
  ) as CashPrice;
  return { option: option(overrides), price };
}

describe("defaultFilters", () => {
  it("starts on the cabin of the form when it has options", () => {
    const options = [option({ cabin: "business" }), option({ cabin: "economy" })];
    expect(defaultFilters(options, "business").cabin).toBe("business");
  });

  it("shows every cabin when the form's cabin has none", () => {
    expect(defaultFilters([option({ cabin: "economy" })], "first").cabin).toBe("all");
  });
});

describe("applyFilters", () => {
  const options = [
    priced({ flightNumbers: ["UA 1"], miles: 30_000, departsAt: "2026-12-10T06:00" }, 600),
    priced(
      { flightNumbers: ["UA 2"], miles: 20_000, departsAt: "2026-12-10T09:00", stops: 1 },
      400,
    ),
    priced({ flightNumbers: ["UA 3"], miles: 10_000, departsAt: "2026-12-10T12:00" }, null),
    priced({ flightNumbers: ["UA 4"], cabin: "business", seatsLeft: 1 }, 2_000),
  ];
  const base = {
    sort: "cash",
    maxStops: null,
    enoughSeats: false,
    promoOnly: false,
    cabin: "all",
    airlines: null,
    totalMinutes: null,
    layoverMinutes: null,
  } as const;
  const numbers = (list: PricedOption[]) => list.map((entry) => entry.option.flightNumbers[0]);

  it("sorts by cash value with unpriced options last", () => {
    expect(numbers(applyFilters(options, base, 1))).toEqual(["UA 2", "UA 1", "UA 4", "UA 3"]);
  });

  it("sorts by miles and by departure", () => {
    expect(numbers(applyFilters(options, { ...base, sort: "miles" }, 1))[0]).toBe("UA 3");
    expect(numbers(applyFilters(options, { ...base, sort: "departure" }, 1))[0]).toBe("UA 1");
  });

  it("keeps one cabin, flights within the stops limit, or flights with enough seats", () => {
    expect(numbers(applyFilters(options, { ...base, cabin: "business" }, 1))).toEqual(["UA 4"]);
    // UA 2 is the only one-stop option: nonstop-only drops it, "1 stop or fewer" keeps it.
    expect(numbers(applyFilters(options, { ...base, maxStops: 0 }, 1))).not.toContain("UA 2");
    expect(numbers(applyFilters(options, { ...base, maxStops: 1 }, 1))).toContain("UA 2");
    expect(numbers(applyFilters(options, { ...base, enoughSeats: true }, 2))).not.toContain("UA 4");
  });

  it("keeps only promo options when asked", () => {
    const list = [
      priced({ flightNumbers: ["UA 1"] }, 600),
      priced({ flightNumbers: ["UA 2"], memberMiles: 15_000, promoSavingsPercent: 25 }, 400),
    ];
    expect(numbers(applyFilters(list, { ...base, promoOnly: true }, 1))).toEqual(["UA 2"]);
  });

  it("keeps options operated by any chosen airline", () => {
    const list = [
      priced({ flightNumbers: ["UA 1"], operatingAirlines: ["United"] }, 600),
      priced({ flightNumbers: ["LH 2"], operatingAirlines: ["United", "Lufthansa"] }, 400),
      priced({ flightNumbers: ["OS 3"], operatingAirlines: ["Austrian"] }, 500),
    ];
    const kept = numbers(applyFilters(list, { ...base, airlines: ["Lufthansa"] }, 1));
    expect(kept).toEqual(["LH 2"]);
    expect(numbers(applyFilters(list, { ...base, airlines: null }, 1))).toHaveLength(3);
  });

  it("keeps options within the total-time range, and always the unmeasured ones", () => {
    const short = priced({ flightNumbers: ["UA 1"], segments: [seg({ travelMinutes: 300 })] }, 600);
    const long = priced({ flightNumbers: ["UA 2"], segments: [seg({ travelMinutes: 600 })] }, 400);
    const unknown = priced({ flightNumbers: ["UA 3"], segments: undefined }, 500);
    const kept = numbers(
      applyFilters([short, long, unknown], { ...base, totalMinutes: { min: 0, max: 400 } }, 1),
    );
    expect(kept).toContain("UA 1");
    expect(kept).not.toContain("UA 2");
    // An option whose journey time cannot be measured is never hidden by the slider.
    expect(kept).toContain("UA 3");
  });

  it("keeps connections whose layovers are all within the range, and nonstops always", () => {
    const tight = priced(
      {
        flightNumbers: ["UA 1"],
        stops: 1,
        segments: [
          seg({ destination: "ORD", arrivesAt: "2026-12-10T10:00" }),
          seg({ origin: "ORD", departsAt: "2026-12-10T10:40" }),
        ],
      },
      600,
    );
    const roomy = priced(
      {
        flightNumbers: ["UA 2"],
        stops: 1,
        segments: [
          seg({ destination: "ORD", arrivesAt: "2026-12-10T10:00" }),
          seg({ origin: "ORD", departsAt: "2026-12-10T15:00" }),
        ],
      },
      400,
    );
    const nonstop = priced({ flightNumbers: ["UA 3"], stops: 0, segments: [seg({})] }, 500);
    const kept = numbers(
      applyFilters([tight, roomy, nonstop], { ...base, layoverMinutes: { min: 60, max: 180 } }, 1),
    );
    expect(kept).not.toContain("UA 1"); // 40-minute layover is below the 60-minute floor
    expect(kept).not.toContain("UA 2"); // 5-hour layover is above the 180-minute ceiling
    expect(kept).toContain("UA 3"); // a nonstop has no layover, so it is always kept
  });
});

describe("duration and layover helpers", () => {
  it("totals flights plus layovers, or null when a flight time is missing", () => {
    expect(
      optionTotalMinutes(
        option({
          segments: [
            seg({ destination: "ORD", arrivesAt: "2026-12-10T10:00", travelMinutes: 120 }),
            seg({ origin: "ORD", departsAt: "2026-12-10T11:00", travelMinutes: 150 }),
          ],
        }),
      ),
    ).toBe(120 + 60 + 150);
    expect(optionTotalMinutes(option({ segments: [seg({ travelMinutes: null })] }))).toBeNull();
    expect(optionTotalMinutes(option({ segments: undefined }))).toBeNull();
  });

  it("reads the layovers of a connection and none for a nonstop", () => {
    expect(
      optionLayovers(
        option({
          segments: [
            seg({ destination: "ORD", arrivesAt: "2026-12-10T10:00" }),
            seg({ origin: "ORD", departsAt: "2026-12-10T12:30" }),
          ],
        }),
      ),
    ).toEqual([150]);
    expect(optionLayovers(option({ segments: [seg({})] }))).toEqual([]);
  });

  it("finds the slider bounds, airlines and promo presence", () => {
    const list = [
      option({ segments: [seg({ travelMinutes: 300 })], operatingAirlines: ["United"] }),
      option({
        segments: [
          seg({ destination: "ORD", arrivesAt: "2026-12-10T10:00", travelMinutes: 120 }),
          seg({ origin: "ORD", departsAt: "2026-12-10T12:00", travelMinutes: 180 }),
        ],
        operatingAirlines: ["United", "Lufthansa"],
        memberMiles: 10_000,
      }),
    ];
    expect(durationBounds(list)).toEqual({ min: 300, max: 420 });
    expect(layoverBounds(list)).toEqual({ min: 120, max: 120 });
    expect(airlineOptions(list)).toEqual(["United", "Lufthansa"]);
    expect(anyPromo(list)).toBe(true);
    expect(maxStopsBound([option({ stops: 0 }), option({ stops: 2 })])).toBe(2);
    expect(maxStopsBound([option({ stops: 0 })])).toBe(0);
    expect(durationBounds([option({ segments: undefined })])).toBeNull();
    expect(layoverBounds([option({ segments: [seg({})] })])).toBeNull();
  });
});

describe("lowestCash and countByCabin", () => {
  it("finds the cheapest priced option and counts the cabins", () => {
    const options = [priced({}, 500), priced({}, null), priced({ cabin: "business" }, 300)];
    expect(lowestCash(options)?.option.cabin).toBe("business");
    expect(countByCabin(options).get("economy")).toBe(2);
    expect(lowestCash([priced({}, null)])).toBeNull();
  });
});
