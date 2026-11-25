/**
 * Tests for the airport search, with a small hand-written list so every
 * ranking rule can be checked on its own.
 */
import { describe, expect, it } from "vitest";
import { metroAirport } from "./metros";
import { airportLabel, findAirport, searchAirports } from "./search";
import type { Airport } from "./types";

function airport(
  code: string,
  name: string,
  city: string,
  country: string,
  large: boolean,
): Airport {
  return { code, name, city, country, large };
}

const AIRPORTS: readonly Airport[] = [
  airport("EWR", "Newark Liberty International Airport", "Newark", "US", true),
  airport("JFK", "John F. Kennedy International Airport", "New York", "US", true),
  airport("LGA", "LaGuardia Airport", "New York", "US", true),
  airport("SWF", "New York Stewart International Airport", "Newburgh", "US", false),
  airport("ORD", "Chicago O'Hare International Airport", "Chicago", "US", true),
  airport("MDW", "Chicago Midway International Airport", "Chicago", "US", false),
  airport("ORK", "Cork Airport", "Cork", "IE", false),
  airport("ORF", "Norfolk International Airport", "Norfolk", "US", false),
  airport("YOR", "Yorkton Demo Airfield", "Orlinda", "CA", false),
  airport("LHR", "London Heathrow Airport", "London", "GB", true),
  airport("LCY", "London City Airport", "London", "GB", false),
  airport("LGB", "Long Beach Airport", "Long Beach", "US", false),
  // Invented: a large airport that matches "long" only through its name.
  airport("XLI", "Long Island Demo Airport", "Islip", "US", true),
  airport("ZRH", "Zürich Airport", "Zurich", "CH", true),
  airport("KIV", "Chișinău International Airport", "Chișinău", "MD", true),
  airport("TOS", "Tromsø Airport, Langnes", "Tromsø", "NO", false),
  airport("SXM", "Princess Juliana International Airport", "", "SX", true),
];

function codes(query: string, limit?: number): string[] {
  return searchAirports(AIRPORTS, query, limit).map((found) => found.code);
}

describe("searchAirports", () => {
  it("returns nothing for an empty or blank query", () => {
    expect(codes("")).toEqual([]);
    expect(codes("   ")).toEqual([]);
    expect(codes(" - ")).toEqual([]);
  });

  it("puts the exact code first, then codes that start with the query", () => {
    // ORD is exact; nothing else starts with "ord".
    expect(codes("ord")[0]).toBe("ORD");
    // "or" starts three codes. ORD is large, the others follow A to Z by city.
    expect(codes("or").slice(0, 3)).toEqual(["ORD", "ORK", "ORF"]);
  });

  it("ranks a code that starts with the query above a city that starts with it", () => {
    // ORD, ORF and ORK match by code. Orlinda (YOR) only matches by city.
    // (Later places go to weak matches such as the "or" inside "Airport".)
    expect(codes("or").slice(0, 4)).toEqual(["ORD", "ORK", "ORF", "YOR"]);
  });

  it("ranks a city that starts with the query above a word match elsewhere", () => {
    // "lon" is London's metro code, so its "all airports" row (LON) leads.
    // After it: London and Long Beach start with "lon"; the invented XLI only
    // has the word "Long" in its name, so it comes last despite being large.
    expect(codes("lon")).toEqual(["LON", "LHR", "LCY", "LGB", "XLI"]);
    // Newark starts with "newark". Nothing else matches.
    expect(codes("newark")).toEqual(["EWR"]);
  });

  it("finds a word that starts with the query anywhere in the city or the name", () => {
    // No code and no city starts with "york". It is the second word of the
    // city "New York", a word in Stewart's name and the start of "Yorkton".
    expect(codes("york")).toEqual(["JFK", "LGA", "SWF", "YOR"]);
  });

  it("lists substring matches last", () => {
    // "ork" is a code prefix of ORK, and only a substring of "york", "cork" and "yorkton".
    expect(codes("ork")).toEqual(["ORK", "JFK", "LGA", "SWF", "YOR"]);
    // "eathr" is only inside "Heathrow".
    expect(codes("eathr")).toEqual(["LHR"]);
  });

  it("puts large airports first inside a rank, then sorts by city", () => {
    // "new" names the New York metro: its all-airports row leads, then the
    // city's airports — the large ones first (New York's two, then Newark's
    // EWR), then the medium airport in Newburgh.
    expect(codes("new")).toEqual(["NYC", "JFK", "LGA", "EWR", "SWF"]);
    // Chicago's group: its all-airports row, the large O'Hare, then medium Midway.
    expect(codes("chicago")).toEqual(["CHI", "ORD", "MDW"]);
  });

  it("requires every word of a multi-word query to match", () => {
    // "london city" matches only London City (LCY); Heathrow has "london" but
    // not "city". "london paris" matches nothing. (Neither is a metro city, so
    // no all-airports row is added.)
    expect(codes("london city")).toEqual(["LCY"]);
    expect(codes("london paris")).toEqual([]);
  });

  it("ignores upper and lower case", () => {
    expect(codes("EWR")).toEqual(["EWR"]);
    expect(codes("NeW yOrK")).toEqual(["NYC", "JFK", "LGA", "EWR", "SWF"]);
  });

  it("ignores accents in the data and in the query", () => {
    expect(codes("chisinau")).toEqual(["KIV"]);
    expect(codes("Chișinău")).toEqual(["KIV"]);
    expect(codes("zurich")).toEqual(["ZRH"]);
    expect(codes("zürich")).toEqual(["ZRH"]);
    expect(codes("tromso")).toEqual(["TOS"]);
  });

  it("ignores apostrophes and punctuation", () => {
    expect(codes("ohare")).toEqual(["ORD"]);
    expect(codes("o'hare")).toEqual(["ORD"]);
    // A label that was filled in earlier still finds its airport while it is edited.
    expect(codes("Newark (EWR")).toEqual(["EWR"]);
    // Punctuation nobody planned for must not stick to a word and hide the match.
    expect(codes("ewr?")).toEqual(["EWR"]);
    expect(codes("[EWR]")).toEqual(["EWR"]);
    expect(codes("newark:")).toEqual(["EWR"]);
    expect(codes("...")).toEqual([]);
  });

  it("puts the exact code above large airports whose city starts with the query", () => {
    const airports = [
      airport("SFO", "San Francisco International Airport", "San Francisco", "US", true),
      airport("SJC", "Norman Y. Mineta San Jose International Airport", "San Jose", "US", true),
      // Invented as a medium airport, so that only the code can put it first.
      airport("SAN", "San Diego Demo Airport", "San Diego", "US", false),
    ];
    expect(searchAirports(airports, "san").map((found) => found.code)).toEqual([
      "SAN",
      "SFO",
      "SJC",
    ]);
  });

  it("keeps an airport on top when its own label is searched", () => {
    const airports = [
      // A large airport whose name starts with the same letters as "Agra" and "AGR".
      airport("CMW", "Ignacio Agramonte International Airport", "Camagüey", "CU", true),
      airport("AGR", "Agra Airport", "Agra", "IN", false),
    ];
    expect(searchAirports(airports, "Agra (AGR)").map((found) => found.code)).toEqual([
      "AGR",
      "CMW",
    ]);

    for (const listed of AIRPORTS) {
      expect(searchAirports(AIRPORTS, airportLabel(listed), 1)).toEqual([listed]);
    }
  });

  it("treats the dotted capital İ like a plain i", () => {
    const airports = [airport("IST", "İstanbul Airport", "İstanbul", "TR", true)];
    expect(searchAirports(airports, "istanbul")).toHaveLength(1);
    expect(searchAirports(airports, "İSTANBUL")).toHaveLength(1);
  });

  it("finds an airport without a city by its name", () => {
    expect(codes("juliana")).toEqual(["SXM"]);
  });

  it("returns at most `limit` airports, eight by default", () => {
    const manyAirports: Airport[] = [];
    for (let index = 0; index < 12; index += 1) {
      manyAirports.push(
        airport(`T${String(index).padStart(2, "0")}`, "Test Airport", "Testville", "US", false),
      );
    }
    expect(searchAirports(manyAirports, "testville")).toHaveLength(8);
    expect(searchAirports(manyAirports, "testville", 3)).toHaveLength(3);
    expect(searchAirports(manyAirports, "testville", 0)).toEqual([]);
    expect(searchAirports(manyAirports, "testville", -1)).toEqual([]);
  });

  it("offers a city's 'all airports' row, then its airports, for a metro code", () => {
    // "nyc" leads with the city's all-airports row (code NYC), then its
    // airports — none of which match "nyc" by code or city on their own.
    expect(codes("nyc")[0]).toBe("NYC");
    expect(codes("nyc").slice(1).sort()).toEqual(["EWR", "JFK", "LGA", "SWF"]);
    // Larger airports first; the small Newburgh field (SWF) comes last.
    expect(codes("nyc").at(-1)).toBe("SWF");
    // London likewise: the city row, then London's airports above Long Beach / Island.
    expect(codes("lon")[0]).toBe("LON");
    expect(codes("lon").slice(1, 3)).toEqual(["LHR", "LCY"]);
    // An unknown three-letter group is still nothing.
    expect(codes("zzz")).toEqual([]);
  });

  it("offers the city's group when the city name is typed, not only its code", () => {
    // Typing the city does what typing "NYC" does: the all-airports row leads,
    // then the city's airports grouped together — Newark (EWR) included, though
    // the query "new york" matches neither its city nor its name.
    expect(codes("new york")).toEqual(["NYC", "JFK", "LGA", "EWR", "SWF"]);
    // A prefix of the city is enough while the person is still typing it.
    expect(codes("londo")[0]).toBe("LON");
    expect(codes("londo").slice(1)).toEqual(["LHR", "LCY"]);
    // A single letter is too little to name a city, so no group is forced.
    expect(codes("l")).not.toContain("LON");
  });

  it("does not change the list it searches", () => {
    const before = AIRPORTS.map((item) => item.code);
    searchAirports(AIRPORTS, "new york");
    expect(AIRPORTS.map((item) => item.code)).toEqual(before);
  });
});

describe("findAirport", () => {
  it("finds an airport by code in any letter case", () => {
    expect(findAirport(AIRPORTS, "EWR")?.city).toBe("Newark");
    expect(findAirport(AIRPORTS, "ewr")?.city).toBe("Newark");
    expect(findAirport(AIRPORTS, " Lhr ")?.city).toBe("London");
  });

  it("returns null for an unknown or empty code", () => {
    expect(findAirport(AIRPORTS, "XXX")).toBeNull();
    expect(findAirport(AIRPORTS, "")).toBeNull();
    // A city is not a code.
    expect(findAirport(AIRPORTS, "Newark")).toBeNull();
  });
});

describe("airportLabel", () => {
  it("shows the city and the code", () => {
    expect(
      airportLabel(airport("EWR", "Newark Liberty International Airport", "Newark", "US", true)),
    ).toBe("Newark (EWR)");
  });

  it("falls back to the airport name when the city is empty", () => {
    expect(
      airportLabel(airport("SXM", "Princess Juliana International Airport", "", "SX", true)),
    ).toBe("Princess Juliana International Airport (SXM)");
    expect(
      airportLabel(airport("SXM", "Princess Juliana International Airport", "  ", "SX", true)),
    ).toBe("Princess Juliana International Airport (SXM)");
  });

  it("labels a city's all-airports entry as such", () => {
    const nyc = metroAirport("nyc");
    expect(nyc?.code).toBe("NYC");
    expect(nyc?.allAirports).toBe(true);
    expect(nyc && airportLabel(nyc)).toBe("New York (all airports)");
    expect(metroAirport("EWR")).toBeNull();
  });
});
