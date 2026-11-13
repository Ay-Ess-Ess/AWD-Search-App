import { describe, expect, it } from "vitest";
import type { CashPrice } from "@/core/pricing";
import type { AwardOption } from "@/core/types";
import {
  applyFilters,
  countByCabin,
  defaultFilters,
  lowestCash,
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
  const base = { sort: "cash", nonstopOnly: false, enoughSeats: false, cabin: "all" } as const;
  const numbers = (list: PricedOption[]) => list.map((entry) => entry.option.flightNumbers[0]);

  it("sorts by cash value with unpriced options last", () => {
    expect(numbers(applyFilters(options, base, 1))).toEqual(["UA 2", "UA 1", "UA 4", "UA 3"]);
  });

  it("sorts by miles and by departure", () => {
    expect(numbers(applyFilters(options, { ...base, sort: "miles" }, 1))[0]).toBe("UA 3");
    expect(numbers(applyFilters(options, { ...base, sort: "departure" }, 1))[0]).toBe("UA 1");
  });

  it("keeps one cabin, nonstop flights or flights with enough seats", () => {
    expect(numbers(applyFilters(options, { ...base, cabin: "business" }, 1))).toEqual(["UA 4"]);
    expect(numbers(applyFilters(options, { ...base, nonstopOnly: true }, 1))).not.toContain("UA 2");
    expect(numbers(applyFilters(options, { ...base, enoughSeats: true }, 2))).not.toContain("UA 4");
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
