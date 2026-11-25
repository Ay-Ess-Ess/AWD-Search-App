/**
 * The rule editor without React: what the form holds while somebody types,
 * and the steps from those values to a checked `PriceRuleDraft`.
 *
 * Text fields keep the text exactly as typed (the rate is a string here), so
 * a half-typed number is never "corrected" under the person's fingers.
 */
import {
  cleanMatch,
  currentRules,
  findConflict,
  formatRate,
  isRuleScheduled,
  priceWithRule,
  type CashPrice,
} from "@/core/pricing";
import type {
  Airline,
  Cabin,
  CurrencyCode,
  Id,
  PriceRule,
  PriceRuleDraft,
  RoundingStep,
  RuleMatch,
  RuleMatchType,
} from "@/core/types";
import { fieldErrors, priceRuleDraftSchema, type ValidationMessageKey } from "@/core/validation";

/** The currencies the editor offers. */
export const RULE_CURRENCIES: readonly CurrencyCode[] = ["USD", "EUR", "GBP", "CAD"];

/** The order of the "Applies to" choices. */
export const RULE_MATCH_TYPES: readonly RuleMatchType[] = ["default", "promo", "cabin", "label"];

/** The example under the fields prices this option. */
export const EXAMPLE_MILES = 10_000;
export const EXAMPLE_TAXES = 5.6;

export type StartsMode = "now" | "later";

export interface RuleFormValues {
  airlineId: Id;
  matchType: RuleMatchType;
  /** Used when `matchType` is "cabin". */
  cabin: Cabin;
  /** Used when `matchType` is "label": the labels that are already chips. */
  labels: string[];
  /** Text in the label box that has not become a chip yet. */
  pendingLabel: string;
  /** The rate exactly as typed, e.g. "0,018". */
  rateText: string;
  addTaxes: boolean;
  rounding: RoundingStep;
  currency: CurrencyCode;
  startsMode: StartsMode;
  /** The value of the date-and-time input, on the viewer's clock: "2026-11-20T09:00". */
  startsAtLocal: string;
}

export interface RuleFormErrors {
  /** Messages of the shared schema, by the draft's field: "ratePerMile", "match.labels" ... */
  fields: Record<string, ValidationMessageKey>;
  /** "Starts" is set to a date and time that is missing or not in the future. */
  startsAtInPast: boolean;
  /** The airline already has another rule for the same target. */
  duplicateTarget: boolean;
}

export const NO_RULE_FORM_ERRORS: RuleFormErrors = {
  fields: {},
  startsAtInPast: false,
  duplicateTarget: false,
};

export type RuleFormCheck =
  { ok: true; draft: PriceRuleDraft } | { ok: false; errors: RuleFormErrors };

/** What every group of fields in the editor receives. */
export interface RuleFieldsProps {
  values: RuleFormValues;
  errors: RuleFormErrors;
  onChange: (changes: Partial<RuleFormValues>) => void;
}

// ---------------------------------------------------------------------------
// Text to numbers and dates
// ---------------------------------------------------------------------------

/** Digits with at most one decimal point: "12", "0.5", ".5", "12." */
const DECIMAL_NUMBER = /^(\d+\.?\d*|\.\d+)$/;

/**
 * Reads a number somebody typed. A comma works as the decimal separator
 * ("0,018"), because that is how much of the world writes it. Anything that
 * is not a plain positive number gives NaN.
 */
export function parseDecimalInput(text: string): number {
  const normalized = text.trim().replace(",", ".");
  if (!DECIMAL_NUMBER.test(normalized)) return Number.NaN;
  return Number(normalized);
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** A moment as the text a date-and-time input wants, on the viewer's clock. */
export function toDateTimeLocalValue(moment: Date): string {
  const day = `${moment.getFullYear()}-${twoDigits(moment.getMonth() + 1)}-${twoDigits(moment.getDate())}`;
  const time = `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`;
  return `${day}T${time}`;
}

const DATE_TIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** The moment a date-and-time input holds, or null while it is empty or incomplete. */
export function parseDateTimeLocal(value: string): Date | null {
  if (!DATE_TIME_LOCAL.test(value)) return null;
  // Without a time zone in the text, JavaScript reads it on the viewer's clock.
  const moment = new Date(value);
  return Number.isNaN(moment.getTime()) ? null : moment;
}

// ---------------------------------------------------------------------------
// Award labels
// ---------------------------------------------------------------------------

/**
 * Adds what was typed to the list of labels. The text may hold several labels
 * separated by commas (pasted lists). Empty labels and repeats are dropped.
 */
export function addLabels(labels: readonly string[], typedText: string): string[] {
  const cleaned = cleanMatch({ type: "label", labels: [...labels, ...typedText.split(",")] });
  return cleaned.type === "label" ? cleaned.labels : [...labels];
}

// ---------------------------------------------------------------------------
// Starting values
// ---------------------------------------------------------------------------

const DEFAULT_CABIN: Cabin = "business";
const DEFAULT_ROUNDING: RoundingStep = 0.01;
const DEFAULT_CURRENCY: CurrencyCode = "USD";

function airlineHasDefaultRule(rules: readonly PriceRule[], airlineId: Id, now: Date): boolean {
  return currentRules(rules, now).some(
    (rule) => rule.airlineId === airlineId && rule.match.type === "default",
  );
}

/** The form for a new rule (`editedRule` is null) or for editing an existing one. */
export function initialRuleFormValues(
  editedRule: PriceRule | null,
  airlines: readonly Airline[],
  rules: readonly PriceRule[],
  now: Date,
): RuleFormValues {
  if (editedRule === null) {
    const airlineId = airlines[0]?.id ?? "";
    return {
      airlineId,
      // An airline needs its default rule first. Once it has one, a second
      // "All awards" rule would be refused, so start on the next likely choice.
      matchType: airlineHasDefaultRule(rules, airlineId, now) ? "label" : "default",
      cabin: DEFAULT_CABIN,
      labels: [],
      pendingLabel: "",
      rateText: "",
      addTaxes: true,
      rounding: DEFAULT_ROUNDING,
      currency: DEFAULT_CURRENCY,
      startsMode: "now",
      startsAtLocal: "",
    };
  }

  // A change that has not started yet opens with its planned start, so saving
  // it again does not silently move the start to "now".
  const scheduled = isRuleScheduled(editedRule, now);
  return {
    airlineId: editedRule.airlineId,
    matchType: editedRule.match.type,
    cabin: editedRule.match.type === "cabin" ? editedRule.match.cabin : DEFAULT_CABIN,
    labels: editedRule.match.type === "label" ? [...editedRule.match.labels] : [],
    pendingLabel: "",
    rateText: formatRate(editedRule.ratePerMile),
    addTaxes: editedRule.addTaxes,
    rounding: editedRule.rounding,
    currency: editedRule.currency,
    startsMode: scheduled ? "later" : "now",
    startsAtLocal: scheduled ? toDateTimeLocalValue(new Date(editedRule.effectiveFrom)) : "",
  };
}

// ---------------------------------------------------------------------------
// From the form to a draft
// ---------------------------------------------------------------------------

function matchFromValues(values: RuleFormValues): RuleMatch {
  if (values.matchType === "promo") return { type: "promo" };
  if (values.matchType === "cabin") return { type: "cabin", cabin: values.cabin };
  if (values.matchType === "label") {
    // Text that is still in the box counts too: people expect "type, then Save" to work.
    return { type: "label", labels: addLabels(values.labels, values.pendingLabel) };
  }
  return { type: "default" };
}

/** The draft as typed, not checked yet. `startsAt` is null for "starts now". */
function draftFromValues(values: RuleFormValues, startsAt: Date | null): PriceRuleDraft {
  const draft: PriceRuleDraft = {
    airlineId: values.airlineId,
    match: matchFromValues(values),
    ratePerMile: parseDecimalInput(values.rateText),
    addTaxes: values.addTaxes,
    rounding: values.rounding,
    currency: values.currency,
  };
  if (startsAt !== null) draft.effectiveFrom = startsAt.toISOString();
  return draft;
}

/**
 * Checks the whole form. `editedLineageId` is the rule being edited (so it
 * does not count as a duplicate of itself); leave it out for a new rule.
 */
export function checkRuleForm(
  values: RuleFormValues,
  rules: readonly PriceRule[],
  now: Date,
  editedLineageId?: Id,
): RuleFormCheck {
  const startsLater = values.startsMode === "later";
  const startsAt = startsLater ? parseDateTimeLocal(values.startsAtLocal) : null;
  const startsAtInPast = startsLater && (startsAt === null || startsAt.getTime() <= now.getTime());

  const parsed = priceRuleDraftSchema.safeParse(draftFromValues(values, startsAt));
  if (!parsed.success) {
    return {
      ok: false,
      errors: { fields: fieldErrors(parsed.error), startsAtInPast, duplicateTarget: false },
    };
  }

  const duplicateTarget = findConflict(rules, parsed.data, now, editedLineageId) !== null;
  if (startsAtInPast || duplicateTarget) {
    return { ok: false, errors: { fields: {}, startsAtInPast, duplicateTarget } };
  }
  return { ok: true, draft: parsed.data };
}

// ---------------------------------------------------------------------------
// The live example under the fields
// ---------------------------------------------------------------------------

/**
 * Prices the example option (10,000 miles and 5.60 in taxes) with the values
 * in the form. Null while the rate is not a number yet.
 */
export function exampleCashPrice(values: RuleFormValues): CashPrice | null {
  const ratePerMile = parseDecimalInput(values.rateText);
  if (Number.isNaN(ratePerMile)) return null;

  // `priceWithRule` wants a complete rule. Only the pricing fields matter to
  // it; the ids and dates below are never looked at.
  const exampleRule: PriceRule = {
    id: "example",
    lineageId: "example",
    airlineId: values.airlineId,
    match: { type: "default" },
    ratePerMile,
    addTaxes: values.addTaxes,
    rounding: values.rounding,
    currency: values.currency,
    effectiveFrom: "1970-01-01T00:00:00.000Z",
    supersededAt: null,
    createdBy: "example",
    createdAt: "1970-01-01T00:00:00.000Z",
  };

  return priceWithRule(
    // The example taxes are in the rule's own currency, so they are added whenever the rule adds taxes.
    { miles: EXAMPLE_MILES, taxes: EXAMPLE_TAXES, taxesCurrency: values.currency, passengers: 1 },
    exampleRule,
  );
}
