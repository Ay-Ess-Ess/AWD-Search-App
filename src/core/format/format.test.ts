/** Tests for the formatters in this folder. */
import { describe, expect, it } from "vitest";
import {
  LOCALE,
  dayOffset,
  formatDateTime,
  formatFlightDate,
  formatCount,
  formatMiles,
  formatMoney,
  formatRelativeTime,
  formatRoute,
  formatTripRoute,
  formatShortDate,
  formatTimeOfDay,
  isValidIsoDate,
  toIsoDate,
  utcDayStart,
} from "./index";
import type { TripLeg } from "../types";

const NOW = new Date("2026-11-13T09:30:00.000Z");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** An ISO moment that lies `ms` milliseconds after NOW (before it when negative). */
function fromNow(ms: number): string {
  return new Date(NOW.getTime() + ms).toISOString();
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("LOCALE", () => {
  it("is US English", () => {
    expect(LOCALE).toBe("en-US");
  });
});

describe("formatMiles", () => {
  it("adds thousands separators", () => {
    expect(formatMiles(80000)).toBe("80,000");
    expect(formatMiles(0)).toBe("0");
    expect(formatMiles(1234567)).toBe("1,234,567");
  });
});

describe("formatCount", () => {
  it("writes a count with thousands separators", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(1234)).toBe("1,234");
  });
});

describe("formatMoney", () => {
  it("always shows two decimals", () => {
    expect(formatMoney(1445.6, "USD")).toBe("$1,445.60");
    expect(formatMoney(5, "USD")).toBe("$5.00");
    expect(formatMoney(0, "USD")).toBe("$0.00");
  });

  it("uses the symbol of other known currencies", () => {
    expect(formatMoney(1445.6, "EUR")).toBe("€1,445.60");
    expect(formatMoney(1445.6, "GBP")).toBe("£1,445.60");
  });

  it("gives the same result when a currency is used a second time", () => {
    expect(formatMoney(10, "CAD")).toBe(formatMoney(10, "CAD"));
  });

  it("writes an unknown currency code after the number", () => {
    expect(formatMoney(1445.6, "XYZ")).toBe("1,445.60 XYZ");
  });

  it("does not throw for a code that is not even three letters", () => {
    expect(formatMoney(1445.6, "")).toBe("1,445.60 ");
    expect(formatMoney(1445.6, "DOLLARS")).toBe("1,445.60 DOLLARS");
  });
});

describe("formatRoute", () => {
  it("joins the airports with an arrow", () => {
    expect(formatRoute("EWR", "LHR")).toBe("EWR → LHR");
  });
});

describe("formatTripRoute", () => {
  /** A flight between the given airports; the date and cabin do not matter here. */
  function leg(origin: string, destination: string): TripLeg {
    return { origin, destination, date: "2026-12-01", cabin: "business" };
  }

  it("joins the two airports of a one-way trip with an arrow", () => {
    expect(formatTripRoute({ tripType: "one_way", legs: [leg("EWR", "LHR")] })).toBe("EWR → LHR");
  });

  it("joins the two airports of a round trip with a two-way arrow", () => {
    const legs = [leg("EWR", "LHR"), leg("LHR", "EWR")];
    expect(formatTripRoute({ tripType: "round_trip", legs })).toBe("EWR ⇄ LHR");
  });

  it("lists every stop of a multi-city trip in the order they are flown", () => {
    const legs = [leg("SFO", "NRT"), leg("NRT", "SIN"), leg("SIN", "SFO")];
    expect(formatTripRoute({ tripType: "multi_city", legs })).toBe("SFO → NRT → SIN → SFO");
  });

  it("writes a slash where a flight leaves from another airport than the last one landed at", () => {
    const legs = [leg("IAD", "FRA"), leg("MUC", "IAD")];
    expect(formatTripRoute({ tripType: "multi_city", legs })).toBe("IAD → FRA / MUC → IAD");
  });

  it("is empty when there are no flights", () => {
    expect(formatTripRoute({ tripType: "one_way", legs: [] })).toBe("");
    expect(formatTripRoute({ tripType: "round_trip", legs: [] })).toBe("");
    expect(formatTripRoute({ tripType: "multi_city", legs: [] })).toBe("");
  });
});

describe("formatFlightDate", () => {
  it("formats a day", () => {
    expect(formatFlightDate("2026-12-01")).toBe("Tue, Dec 1, 2026");
  });

  it("formats the day of a local date-time, even late at night", () => {
    expect(formatFlightDate("2026-12-01T23:59")).toBe("Tue, Dec 1, 2026");
    expect(formatFlightDate("2026-12-01T00:00")).toBe("Tue, Dec 1, 2026");
  });

  it("returns text it cannot read unchanged", () => {
    expect(formatFlightDate("soon")).toBe("soon");
    expect(formatFlightDate("2026-02-30")).toBe("2026-02-30");
  });
});

describe("formatShortDate", () => {
  it("shows the month and the day", () => {
    expect(formatShortDate("2026-12-01")).toBe("Dec 1");
    expect(formatShortDate("2026-01-31T06:20")).toBe("Jan 31");
  });

  it("returns text it cannot read unchanged", () => {
    expect(formatShortDate("")).toBe("");
  });
});

describe("formatTimeOfDay", () => {
  it("takes the time from the text", () => {
    expect(formatTimeOfDay("2026-12-01T18:05")).toBe("18:05");
    expect(formatTimeOfDay("2026-12-01T00:00")).toBe("00:00");
  });

  it("drops seconds", () => {
    expect(formatTimeOfDay("2026-12-01T18:05:30")).toBe("18:05");
  });

  it("is empty when there is no time", () => {
    expect(formatTimeOfDay("2026-12-01")).toBe("");
  });
});

describe("dayOffset", () => {
  it("is 0 for a flight that lands the same day", () => {
    expect(dayOffset("2026-12-01T08:00", "2026-12-01T11:30")).toBe(0);
  });

  it("is 1 for an overnight flight", () => {
    expect(dayOffset("2026-12-01T18:05", "2026-12-02T06:20")).toBe(1);
  });

  it("is 2 for a long trip westwards over the date line", () => {
    expect(dayOffset("2026-12-01T23:30", "2026-12-03T06:00")).toBe(2);
  });

  it("is -1 for a flight eastwards over the date line", () => {
    expect(dayOffset("2026-12-02T00:30", "2026-12-01T13:45")).toBe(-1);
  });

  it("counts across the end of a month and of a year", () => {
    expect(dayOffset("2026-12-31T22:00", "2027-01-01T06:00")).toBe(1);
    expect(dayOffset("2028-02-28T22:00", "2028-03-01T06:00")).toBe(2);
  });

  it("is 0 when a date cannot be read", () => {
    expect(dayOffset("unknown", "2026-12-01T06:00")).toBe(0);
  });
});

describe("formatDateTime", () => {
  it("shows the moment on the viewer's own 24-hour clock", () => {
    const value = "2026-11-13T14:05:00.000Z";
    // Worked out with the local clock too, so the test passes in any time zone.
    const local = new Date(value);
    const hours = String(local.getHours()).padStart(2, "0");
    const minutes = String(local.getMinutes()).padStart(2, "0");
    const expected = `${MONTHS[local.getMonth()]} ${local.getDate()}, ${local.getFullYear()}, ${hours}:${minutes}`;

    expect(formatDateTime(value)).toBe(expected);
  });

  it("writes midnight as 00, not 24", () => {
    const localMidnight = new Date(2026, 10, 13, 0, 5);
    expect(formatDateTime(localMidnight.toISOString())).toBe("Nov 13, 2026, 00:05");
  });

  it("returns text it cannot read unchanged", () => {
    expect(formatDateTime("not a date")).toBe("not a date");
  });
});

describe("formatRelativeTime", () => {
  it("says now for anything under a minute, past or future", () => {
    expect(formatRelativeTime(fromNow(0), NOW)).toBe("now");
    expect(formatRelativeTime(fromNow(-59 * SECOND), NOW)).toBe("now");
    expect(formatRelativeTime(fromNow(59 * SECOND), NOW)).toBe("now");
  });

  it("uses minutes from one minute on", () => {
    expect(formatRelativeTime(fromNow(-MINUTE), NOW)).toBe("1 min. ago");
    expect(formatRelativeTime(fromNow(-12 * MINUTE), NOW)).toBe("12 min. ago");
    expect(formatRelativeTime(fromNow(-59 * MINUTE - 59 * SECOND), NOW)).toBe("59 min. ago");
  });

  it("uses hours from sixty minutes on", () => {
    expect(formatRelativeTime(fromNow(-60 * MINUTE), NOW)).toBe("1 hr. ago");
    expect(formatRelativeTime(fromNow(-23 * HOUR - 59 * MINUTE), NOW)).toBe("23 hr. ago");
  });

  it("uses days from twenty-four hours on, and never weeks", () => {
    expect(formatRelativeTime(fromNow(-24 * HOUR), NOW)).toBe("yesterday");
    expect(formatRelativeTime(fromNow(-3 * DAY), NOW)).toBe("3 days ago");
    expect(formatRelativeTime(fromNow(-30 * DAY), NOW)).toBe("30 days ago");
  });

  it("works for moments in the future", () => {
    expect(formatRelativeTime(fromNow(5 * MINUTE), NOW)).toBe("in 5 min.");
    expect(formatRelativeTime(fromNow(2 * HOUR), NOW)).toBe("in 2 hr.");
    expect(formatRelativeTime(fromNow(DAY), NOW)).toBe("tomorrow");
    expect(formatRelativeTime(fromNow(4 * DAY), NOW)).toBe("in 4 days");
  });

  it("is empty when the moment cannot be read", () => {
    expect(formatRelativeTime("not a date", NOW)).toBe("");
  });
});

describe("toIsoDate", () => {
  it("gives the local calendar day", () => {
    expect(toIsoDate(new Date(2026, 10, 13, 23, 59))).toBe("2026-11-13");
    expect(toIsoDate(new Date(2026, 10, 13, 0, 0))).toBe("2026-11-13");
  });

  it("pads the month and the day", () => {
    expect(toIsoDate(new Date(2026, 0, 5, 12, 0))).toBe("2026-01-05");
  });
});

describe("utcDayStart and isValidIsoDate", () => {
  it("reads the day at the start of the text", () => {
    expect(utcDayStart("2026-12-01")).toBe(Date.UTC(2026, 11, 1));
    expect(utcDayStart("2026-12-01T18:05")).toBe(Date.UTC(2026, 11, 1));
  });

  it("refuses days that do not exist", () => {
    expect(utcDayStart("2026-02-30")).toBeNull();
    expect(utcDayStart("2026-13-01")).toBeNull();
    expect(utcDayStart("tomorrow")).toBeNull();
  });

  it("accepts only a whole, real day", () => {
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-12-01T18:05")).toBe(false);
    expect(isValidIsoDate("2026-1-1")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);
  });
});
