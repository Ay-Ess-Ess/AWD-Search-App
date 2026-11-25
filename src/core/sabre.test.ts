import { describe, expect, it } from "vitest";
import { sabreDate, sabreDayCode, sabreItinerary, sabreTime } from "./sabre";
import type { FlightSegment } from "./types";

function segment(overrides: Partial<FlightSegment>): FlightSegment {
  return {
    carrier: "TP",
    flightNumber: "248",
    bookingClass: "S",
    origin: "LAX",
    destination: "LIS",
    departsAt: "2027-06-15T16:45",
    arrivesAt: "2027-06-16T11:45",
    equipment: null,
    equipmentName: null,
    travelMinutes: null,
    ...overrides,
  };
}

describe("sabreTime", () => {
  it("formats clock times the Sabre way", () => {
    expect(sabreTime("2027-06-15T16:45")).toBe("445P");
    expect(sabreTime("2027-06-16T11:45")).toBe("1145A");
    expect(sabreTime("2027-06-17T03:40")).toBe("340A");
    expect(sabreTime("2027-06-15T00:30")).toBe("1230A");
    expect(sabreTime("2027-06-15T12:00")).toBe("1200P");
  });
});

describe("sabreDate and sabreDayCode", () => {
  it("formats the date and the day-of-week letter", () => {
    expect(sabreDate("2027-06-15T16:45")).toBe("15JUN");
    // 15/16/17 June 2027 are Tuesday, Wednesday, Thursday.
    expect(sabreDayCode("2027-06-15T16:45")).toBe("T");
    expect(sabreDayCode("2027-06-16T11:45")).toBe("W");
    expect(sabreDayCode("2027-06-17T03:40")).toBe("Q");
    // A single-digit day keeps its leading zero.
    expect(sabreDate("2027-06-05T10:00")).toBe("05JUN");
  });
});

describe("sabreItinerary", () => {
  it("writes the trip as Sabre itinerary lines, segment by segment", () => {
    const segments: FlightSegment[] = [
      segment({}),
      segment({
        flightNumber: "900",
        bookingClass: "H",
        origin: "LIS",
        destination: "ATH",
        departsAt: "2027-06-16T21:30",
        arrivesAt: "2027-06-17T03:40",
      }),
    ];
    expect(sabreItinerary(segments, 1)).toBe(
      " 1 TP 248S 15JUN T LAXLIS SS1  445P 1145A 16JUN W\n" +
        " 2 TP 900H 16JUN W LISATH SS1  930P 340A 17JUN Q",
    );
  });

  it("uses the seat count and copes with a missing booking class", () => {
    const line = sabreItinerary([segment({ bookingClass: null })], 2);
    expect(line).toBe(" 1 TP 248 15JUN T LAXLIS SS2  445P 1145A 16JUN W");
  });
});
