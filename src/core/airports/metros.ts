/**
 * IATA metropolitan area codes: the short code a city is known by when it has
 * more than one airport, such as "NYC" for New York (JFK, EWR, LGA …) or
 * "LON" for London. United accepts these codes directly and then lists every
 * airport in the city in one search, exactly as its own site does when you
 * pick "All airports".
 *
 * So a metro code is offered as a real choice in the From / To list (an
 * "all airports" row) and flows through the search like an airport code; the
 * results then carry each flight's real airport (JFK, LGA …).
 *
 * Only true metro codes are listed, never a code that is itself an airport
 * (so "BOM" or "BSL", which are airports, are not here): otherwise picking the
 * city and picking the airport would clash.
 */
import { toSearchText } from "./normalize";
import type { Airport } from "./types";

export interface Metro {
  /** The metro code, e.g. "NYC". */
  code: string;
  /** The city shown in the list, e.g. "New York". */
  city: string;
  /** Two-letter ISO country code, e.g. "US". */
  country: string;
  /** The airports it covers, best-known first. Codes not in the data are skipped. */
  airports: readonly string[];
}

export const METROS: readonly Metro[] = [
  { code: "NYC", city: "New York", country: "US", airports: ["JFK", "EWR", "LGA", "HPN", "SWF", "ISP"] }, // prettier-ignore
  { code: "LON", city: "London", country: "GB", airports: ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"] }, // prettier-ignore
  { code: "WAS", city: "Washington", country: "US", airports: ["IAD", "DCA", "BWI"] },
  { code: "CHI", city: "Chicago", country: "US", airports: ["ORD", "MDW"] },
  { code: "PAR", city: "Paris", country: "FR", airports: ["CDG", "ORY", "BVA"] },
  { code: "TYO", city: "Tokyo", country: "JP", airports: ["HND", "NRT"] },
  { code: "OSA", city: "Osaka", country: "JP", airports: ["KIX", "ITM", "UKB"] },
  { code: "MIL", city: "Milan", country: "IT", airports: ["MXP", "LIN", "BGY"] },
  { code: "ROM", city: "Rome", country: "IT", airports: ["FCO", "CIA"] },
  { code: "MOW", city: "Moscow", country: "RU", airports: ["SVO", "DME", "VKO", "ZIA"] },
  { code: "STO", city: "Stockholm", country: "SE", airports: ["ARN", "BMA", "NYO", "VST"] },
  { code: "BUE", city: "Buenos Aires", country: "AR", airports: ["EZE", "AEP"] },
  { code: "SAO", city: "São Paulo", country: "BR", airports: ["GRU", "CGH", "VCP"] },
  { code: "RIO", city: "Rio de Janeiro", country: "BR", airports: ["GIG", "SDU"] },
  { code: "BJS", city: "Beijing", country: "CN", airports: ["PEK", "PKX", "NAY"] },
  { code: "SEL", city: "Seoul", country: "KR", airports: ["ICN", "GMP"] },
  { code: "YTO", city: "Toronto", country: "CA", airports: ["YYZ", "YTZ", "YHM"] },
  { code: "YMQ", city: "Montreal", country: "CA", airports: ["YUL", "YMX"] },
  { code: "JKT", city: "Jakarta", country: "ID", airports: ["CGK", "HLP"] },
];

const BY_CODE = new Map(METROS.map((metro) => [metro.code.toLowerCase(), metro]));

/** The plain city of each metro, for matching a typed city name against. */
const BY_CITY: readonly { city: string; metro: Metro }[] = METROS.map((metro) => ({
  city: toSearchText(metro.city),
  metro,
}));

/** The metro for a code or normalized query ("nyc", " NYC "), or null. */
export function metroFor(code: string): Metro | null {
  return BY_CODE.get(code.trim().toLowerCase()) ?? null;
}

/**
 * The metro a typed query points at: its code ("nyc"), or the start of its
 * city ("new", "new york" → New York). This is what lets typing the city, not
 * only the three-letter metro code, offer the city's "all airports" row and
 * group its airports under it. A single letter is ignored, so "l" on its own
 * does not surface London.
 */
export function metroForQuery(query: string): Metro | null {
  const byCode = metroFor(query);
  if (byCode !== null) return byCode;
  const text = toSearchText(query);
  if (text.length < 2) return null;
  return BY_CITY.find(({ city }) => city.startsWith(text))?.metro ?? null;
}

/** The marker name of an "all airports" entry. Rendering keys off `allAirports`, not this. */
export const ALL_AIRPORTS_NAME = "All airports";

/**
 * The "all airports" list entry for a metro code (any case), or null. It looks
 * like an airport whose code is the metro code, so it flows through the search
 * unchanged; `allAirports` marks it for the list and keeps it apart from a
 * real airport.
 */
export function metroAirport(code: string): Airport | null {
  const metro = metroFor(code);
  if (metro === null) return null;
  return {
    code: metro.code,
    name: ALL_AIRPORTS_NAME,
    city: metro.city,
    country: metro.country,
    large: true,
    allAirports: true,
  };
}
