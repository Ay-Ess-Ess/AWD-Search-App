import "server-only";

/**
 * Database rows and how they become the shapes of `src/core/types.ts`.
 *
 * The row types describe what the queries in this folder select. The
 * database's own checks (supabase/migrations) guarantee the text values, e.g.
 * that `role` is one of the three roles.
 */
import type {
  Airline,
  AuditAction,
  AuditEntry,
  Cabin,
  CurrencyCode,
  PriceRule,
  Role,
  RoundingStep,
  RuleMatch,
  SavedOption,
  Search,
  Settings,
  TripLeg,
  TripType,
  User,
  UserStatus,
} from "@/core/types";

function iso(value: Date): string {
  return value.toISOString();
}

function isoOrNull(value: Date | null): string | null {
  return value === null ? null : value.toISOString();
}

export interface ProfileRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  created_at: Date;
}

export function toUser(row: ProfileRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    createdAt: iso(row.created_at),
  };
}

export interface AirlineRow {
  id: string;
  code: string;
  name: string;
  enabled: boolean;
  site_patterns: string[];
  connector_min_version: string;
  last_ok_at: Date | null;
  last_error_at: Date | null;
}

export function toAirline(row: AirlineRow): Airline {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    enabled: row.enabled,
    sitePatterns: row.site_patterns,
    connectorMinVersion: row.connector_min_version,
    lastOkAt: isoOrNull(row.last_ok_at),
    lastErrorAt: isoOrNull(row.last_error_at),
  };
}

export interface RuleRow {
  id: string;
  lineage_id: string;
  airline_id: string;
  match: RuleMatch;
  rate_per_mile: number;
  add_taxes: boolean;
  rounding: RoundingStep;
  currency: CurrencyCode;
  effective_from: Date;
  superseded_at: Date | null;
  created_by: string;
  created_at: Date;
}

export function toRule(row: RuleRow): PriceRule {
  return {
    id: row.id,
    lineageId: row.lineage_id,
    airlineId: row.airline_id,
    match: row.match,
    ratePerMile: row.rate_per_mile,
    addTaxes: row.add_taxes,
    rounding: row.rounding,
    currency: row.currency,
    effectiveFrom: iso(row.effective_from),
    supersededAt: isoOrNull(row.superseded_at),
    createdBy: row.created_by,
    createdAt: iso(row.created_at),
  };
}

export interface SearchRow {
  id: string;
  user_id: string;
  airline_id: string;
  trip_type: TripType;
  legs: TripLeg[];
  passengers: number;
  created_at: Date;
}

export function toSearch(row: SearchRow): Search {
  return {
    id: row.id,
    userId: row.user_id,
    airlineId: row.airline_id,
    tripType: row.trip_type,
    legs: row.legs,
    passengers: row.passengers,
    createdAt: iso(row.created_at),
  };
}

export interface OptionRow {
  id: string;
  search_id: string;
  airline_id: string;
  seen_at: Date;
  seen_by: string;
  origin: string;
  destination: string;
  departs_at: string;
  arrives_at: string;
  stops: number;
  stop_airports: string[];
  flight_numbers: string[];
  operating_airlines: string[];
  cabin: Cabin;
  award_label: string | null;
  miles: number;
  taxes: number;
  taxes_currency: CurrencyCode;
  seats_left: number | null;
}

export function toSavedOption(row: OptionRow): SavedOption {
  return {
    id: row.id,
    searchId: row.search_id,
    airlineId: row.airline_id,
    seenAt: iso(row.seen_at),
    seenBy: row.seen_by,
    origin: row.origin,
    destination: row.destination,
    departsAt: row.departs_at,
    arrivesAt: row.arrives_at,
    stops: row.stops,
    stopAirports: row.stop_airports,
    flightNumbers: row.flight_numbers,
    operatingAirlines: row.operating_airlines,
    cabin: row.cabin,
    awardLabel: row.award_label,
    miles: row.miles,
    taxes: row.taxes,
    taxesCurrency: row.taxes_currency,
    seatsLeft: row.seats_left,
  };
}

export interface SettingsRow {
  save_options: boolean;
  retention_days: number;
  banner_text: string;
  disclaimer_text: string;
  min_extension_version: string;
  extension_download_url: string;
  overlay_message: string;
}

export function toSettings(row: SettingsRow): Settings {
  return {
    saveOptions: row.save_options,
    retentionDays: row.retention_days,
    bannerText: row.banner_text,
    disclaimerText: row.disclaimer_text,
    minExtensionVersion: row.min_extension_version,
    extensionDownloadUrl: row.extension_download_url,
    overlayMessage: row.overlay_message,
  };
}

export interface AuditRow {
  id: string;
  user_id: string;
  action: AuditAction;
  target: string;
  old_value: string | null;
  new_value: string | null;
  created_at: Date;
}

export function toAuditEntry(row: AuditRow): AuditEntry {
  return {
    id: row.id,
    userId: row.user_id,
    action: row.action,
    target: row.target,
    oldValue: row.old_value,
    newValue: row.new_value,
    createdAt: iso(row.created_at),
  };
}
