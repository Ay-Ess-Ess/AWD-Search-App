import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  daysOfMonth,
  isDayInRange,
  monthOf,
  sameDayInMonth,
  weekdayFromMonday,
} from "./calendar";
import { formatDayLabel, formatMonthTitle, formatSpokenDay } from "./dates";

describe("calendar arithmetic", () => {
  it("moves by days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("moves by months across years", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(monthOf("2026-12-10")).toBe("2026-12");
  });

  it("lists the days of a month, leap years included", () => {
    expect(daysOfMonth("2026-02")).toHaveLength(28);
    expect(daysOfMonth("2028-02")).toHaveLength(29);
    expect(daysOfMonth("2026-12")[0]).toBe("2026-12-01");
    expect(daysOfMonth("2026-12").at(-1)).toBe("2026-12-31");
  });

  it("keeps the day of the month when changing months, within the month", () => {
    expect(sameDayInMonth("2026-01-31", "2026-02")).toBe("2026-02-28");
    expect(sameDayInMonth("2026-01-15", "2026-02")).toBe("2026-02-15");
  });

  it("counts weekdays from Monday", () => {
    expect(weekdayFromMonday("2026-11-16")).toBe(0); // a Monday
    expect(weekdayFromMonday("2026-11-15")).toBe(6); // a Sunday
  });

  it("checks a range with open ends", () => {
    expect(isDayInRange("2026-11-13", "2026-11-13", "")).toBe(true);
    expect(isDayInRange("2026-11-12", "2026-11-13", "")).toBe(false);
    expect(isDayInRange("2027-11-01", "", "2027-10-31")).toBe(false);
  });
});

describe("day labels", () => {
  it("writes days the way the design does", () => {
    expect(formatDayLabel("2026-12-10")).toBe("Thu 10 Dec 2026");
    expect(formatDayLabel("2026-12-10", false)).toBe("Thu 10 Dec");
    expect(formatMonthTitle("2026-12")).toBe("December 2026");
    expect(formatSpokenDay("2026-12-10")).toBe("Thursday, 10 December 2026");
  });
});
