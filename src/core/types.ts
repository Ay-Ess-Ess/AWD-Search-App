/**
 * Domain model: the single source of truth for the data shapes used by the
 * website today and by the API and the browser extension later.
 *
 * Rules for everything inside `src/core`:
 *  - no React, no Next.js, no browser-only and no server-only APIs;
 *  - plain data and pure functions only.
 * That keeps this folder portable: the extension and the API routes can import
 * it unchanged.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export type Id = string;

/** A moment in time, ISO 8601 in UTC, e.g. "2026-11-13T09:30:00.000Z". */
export type IsoDateTime = string;

/** A calendar day, e.g. "2026-12-01". */
export type IsoDate = string;

/**
 * Wall-clock time at an airport, without a time zone, e.g. "2026-12-01T18:05".
 * Airline pages show local times, so that is what we store.
 */
export type LocalDateTime = string;

/** ISO 4217 code, e.g. "USD". */
export type CurrencyCode = string;

/** IATA airport code, e.g. "EWR". */
export type AirportCode = string;

export const CABINS = ["economy", "premium_economy", "business", "first"] as const;
export type Cabin = (typeof CABINS)[number];

export const ROLES = ["owner", "admin", "member"] as const;
export type Role = (typeof ROLES)[number];

// ---------------------------------------------------------------------------
// Airlines
// ---------------------------------------------------------------------------

export interface Airline {
  id: Id;
  /** Stable key that links the airline to its connector, e.g. "united". */
  code: string;
  /** Plain-text name. No logos, no brand colours. */
  name: string;
  /** Off means: no search button, no overlay, nothing saved, hidden on the board. */
  enabled: boolean;
  /** Address patterns of the airline's award results pages (used by the extension). */
  sitePatterns: string[];
  /** Oldest connector version that is still allowed to send data. */
  connectorMinVersion: string;
  /** Last time the connector found prices on a results page. */
  lastOkAt: IsoDateTime | null;
  /** Last time the connector matched a page but could not read it. */
  lastErrorAt: IsoDateTime | null;
}

export type ConnectorHealth = "ok" | "error" | "idle" | "unknown";

// ---------------------------------------------------------------------------
// Pricing rules
// ---------------------------------------------------------------------------

/** Cash prices are rounded to the nearest multiple of one of these amounts. */
export const ROUNDING_STEPS = [0.01, 1, 5, 10] as const;
export type RoundingStep = (typeof ROUNDING_STEPS)[number];

/**
 * What a rule applies to. A promo match wins first, then the most specific of
 * the rest: label, then cabin, then default.
 */
export type RuleMatch =
  | { type: "default" }
  /**
   * Award options that show a lower member/promo price (an `AwardOption` with
   * `memberMiles`). These are priced on the member miles, and this rule's rate
   * is used for them instead of any label, cabin or default rule.
   */
  | { type: "promo" }
  | { type: "cabin"; cabin: Cabin }
  /** Case-insensitive "contains" on the award label the airline shows. */
  | { type: "label"; labels: string[] };

export type RuleMatchType = RuleMatch["type"];

/**
 * One version of a pricing rule. Versions are never edited: a change creates a
 * new version and closes the previous one, so history and undo stay possible.
 */
export interface PriceRule {
  id: Id;
  /** Shared by every version of the same rule. */
  lineageId: Id;
  airlineId: Id;
  match: RuleMatch;
  /** Cash value of one mile, in `currency`. Zero means "show no cash price". */
  ratePerMile: number;
  /** Add the airline's taxes and fees on top of the miles value. */
  addTaxes: boolean;
  rounding: RoundingStep;
  currency: CurrencyCode;
  /** The version applies from this moment on. */
  effectiveFrom: IsoDateTime;
  /** Set when a newer version replaced this one, or when the rule was removed. */
  supersededAt: IsoDateTime | null;
  createdBy: Id;
  createdAt: IsoDateTime;
}

/** The editable fields of a rule, as entered in the rule editor. */
export interface PriceRuleDraft {
  airlineId: Id;
  match: RuleMatch;
  ratePerMile: number;
  addTaxes: boolean;
  rounding: RoundingStep;
  currency: CurrencyCode;
  /** Leave empty to apply the change immediately. */
  effectiveFrom?: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Searches and options
// ---------------------------------------------------------------------------

/**
 * - one_way:    one flight
 * - round_trip: two flights; the second flies back between the same airports
 * - multi_city: two or more flights, each with its own airports
 */
export const TRIP_TYPES = ["one_way", "round_trip", "multi_city"] as const;
export type TripType = (typeof TRIP_TYPES)[number];

/** One flight of a trip: the four things the search form asks for per flight. */
export interface TripLeg {
  origin: AirportCode;
  destination: AirportCode;
  date: IsoDate;
  cabin: Cabin;
}

/** What the search form asks for. The rules of a valid trip are in `src/core/trips.ts`. */
export interface SearchQuery {
  tripType: TripType;
  /** The flights in the order they are flown, each on the same day as or after the one before. */
  legs: TripLeg[];
  /** Travellers on every flight of the trip. */
  passengers: number;
}

/** One flight and the number of travellers: what an airline's award search is opened with. */
export interface LegQuery extends TripLeg {
  passengers: number;
}

/** A search a team member started from the search page. */
export interface Search extends SearchQuery {
  id: Id;
  userId: Id;
  airlineId: Id;
  createdAt: IsoDateTime;
}

/**
 * One flight segment of an award option, with the detail needed to read a
 * trip segment by segment and to re-key it into a GDS (Sabre). The booking
 * class is the award class of the option this segment belongs to.
 */
export interface FlightSegment {
  /** Marketing-carrier code, e.g. "UA". */
  carrier: string;
  /** Flight number without the carrier, e.g. "510". */
  flightNumber: string;
  /** The award booking class (RBD), e.g. "X". Null when the airline did not give one. */
  bookingClass: string | null;
  origin: AirportCode;
  destination: AirportCode;
  departsAt: LocalDateTime;
  arrivesAt: LocalDateTime;
  /** Equipment (aircraft) code, e.g. "789". Null when unknown. */
  equipment: string | null;
  /** Equipment description, e.g. "Boeing 787-9 Dreamliner". Null when unknown. */
  equipmentName: string | null;
  /** Flight time of this segment in minutes, as the airline gives it. */
  travelMinutes: number | null;
}

/**
 * One award option exactly as an airline page shows it.
 * This is what a connector returns; it never contains a cash price.
 */
export interface AwardOption {
  origin: AirportCode;
  destination: AirportCode;
  departsAt: LocalDateTime;
  arrivesAt: LocalDateTime;
  stops: number;
  /** Airports where the trip connects, in order. Empty for a nonstop flight. */
  stopAirports: AirportCode[];
  /** One entry per flight segment, e.g. ["UA 960", "LH 902"]. */
  flightNumbers: string[];
  /** Plain-text names of the airlines that operate the segments, in order, without repeats. */
  operatingAirlines: string[];
  cabin: Cabin;
  /** The award label printed on the page, e.g. "Saver Award". */
  awardLabel: string | null;
  /** Miles for ONE passenger. */
  miles: number;
  /**
   * The lower "members pay" miles an airline promo shows for ONE passenger,
   * when it is a real discount (below `miles`). Absent when there is no promo.
   */
  memberMiles?: number;
  /** Percent saved by the member/promo price versus `miles`. Absent without a promo. */
  promoSavingsPercent?: number;
  /** Taxes and fees for ONE passenger. */
  taxes: number;
  taxesCurrency: CurrencyCode;
  /** Seats left at this price, when the airline shows it. */
  seatsLeft: number | null;
  /** Each flight segment in order, for the itinerary view. Absent on older saved options. */
  segments?: FlightSegment[];
}

/** An option that was viewed and saved to the results board. */
export interface SavedOption extends AwardOption {
  id: Id;
  searchId: Id;
  airlineId: Id;
  seenAt: IsoDateTime;
  seenBy: Id;
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

export type UserStatus = "active" | "invited";

export interface User {
  id: Id;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  createdAt: IsoDateTime;
}

export interface Session {
  user: User;
}

// ---------------------------------------------------------------------------
// Settings, audit log, dashboard
// ---------------------------------------------------------------------------

export interface Settings {
  /** When off, viewed options are not saved to the board. */
  saveOptions: boolean;
  /** Saved options older than this are deleted by the daily cleanup. */
  retentionDays: number;
  /** Notice shown at the top of every page. Empty hides it. */
  bannerText: string;
  /** Legal note shown in the footer, e.g. "Not affiliated with any airline". */
  disclaimerText: string;
}

export const AUDIT_ACTIONS = [
  "airline.enabled",
  "airline.disabled",
  "rule.created",
  "rule.updated",
  "rule.removed",
  "rule.undone",
  "settings.updated",
  "options.cleared",
  "team.invited",
  "team.removed",
  "team.role_changed",
  "team.password_reset",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  id: Id;
  userId: Id;
  action: AuditAction;
  /** What was changed, in plain words, e.g. "United" or "United · label Saver". */
  target: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: IsoDateTime;
}

export interface DashboardStats {
  searchesToday: number;
  /** Searches run in the last seven days (today included). */
  searchesThisWeek: number;
}
