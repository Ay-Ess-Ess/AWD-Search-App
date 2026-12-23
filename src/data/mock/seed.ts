/**
 * The data the demo starts with (and returns to after "reset"): an invented
 * team, three airlines, United's pricing rules with a little history, a few
 * searches and the audit entries that match all of it.
 */
import { createRule, reviseRule, type RuleChangeContext } from "@/core/pricing";
import type {
  Airline,
  AuditEntry,
  Id,
  PriceRule,
  PriceRuleDraft,
  Settings,
  User,
} from "@/core/types";
import { ADMIN_EMAIL, INVITED_EMAIL, OWNER_EMAIL, SEED_PEOPLE } from "./accounts";
import { ruleTarget, ruleValues } from "@/core/audit-wording";
import { daysAgo, minutesAgo, MS_PER_MINUTE } from "./dates";
import { buildSeedSearches } from "./seed-flights";
import { SCHEMA_VERSION, type MockState } from "./state";

const UNITED_NAME = "United";

/** The cash value of a mile the demo team uses for United. */
const DEFAULT_RATE = 0.016;
const SAVER_RATE_AT_FIRST = 0.017;
const SAVER_RATE_NOW = 0.018;
/**
 * A promo (cardmember) award sells at a higher rate per mile than a standard
 * one, so the lower member miles do not always win on cash: a deep discount
 * still beats it, a shallow one does not. That is why both prices are shown.
 */
const PROMO_RATE = 0.02;

const RULES_CREATED_DAYS_AGO = 30;
const SAVER_RATE_CHANGED_DAYS_AGO = 5;

const SEED_SETTINGS: Settings = {
  saveOptions: true,
  retentionDays: 30,
  bannerText: "",
  disclaimerText:
    "Milepost is a private viewing tool. It is not affiliated with any airline and does not book tickets.",
};

function buildUsers(now: Date, newId: () => Id): User[] {
  return SEED_PEOPLE.map((person) => ({
    id: newId(),
    email: person.email,
    name: person.name,
    role: person.role,
    status: person.status,
    createdAt: daysAgo(now, person.createdDaysAgo),
  }));
}

function findUser(users: readonly User[], email: string): User {
  const user = users.find((candidate) => candidate.email === email);
  // Only a typo in the seed data can cause this.
  if (user === undefined) throw new Error(`Seed data names an unknown user: ${email}`);
  return user;
}

function buildAirlines(now: Date, newId: () => Id): Airline[] {
  return [
    {
      id: newId(),
      code: "united",
      name: UNITED_NAME,
      enabled: true,
      sitePatterns: ["https://www.united.com/*/fsr/choose-flights*"],
      connectorMinVersion: "1.0.0",
      lastOkAt: minutesAgo(now, 12),
      lastErrorAt: null,
    },
    {
      // Qatar Airways (Privilege Club). Its connector is speculative until a real
      // capture confirms it (connectorMinVersion stays below 1.0.0), but it is
      // switched on in the demo so the whole flow can be explored.
      id: newId(),
      code: "qatar",
      name: "Qatar Airways",
      enabled: true,
      sitePatterns: ["https://www.qatarairways.com/app/booking/*"],
      connectorMinVersion: "0.1.0",
      lastOkAt: null,
      lastErrorAt: null,
    },
    // The next two have no connector yet. They are switched off and show how
    // more airlines will appear in the admin panel.
    {
      id: newId(),
      code: "american",
      name: "American",
      enabled: false,
      sitePatterns: [],
      connectorMinVersion: "1.0.0",
      lastOkAt: null,
      lastErrorAt: null,
    },
    {
      id: newId(),
      code: "aircanada",
      name: "Air Canada",
      enabled: false,
      sitePatterns: [],
      connectorMinVersion: "1.0.0",
      lastOkAt: null,
      lastErrorAt: null,
    },
    {
      // KLM (Flying Blue). Its reader is confirmed from a real capture, but the
      // worker's form-driving is not yet live-tested (connectorMinVersion stays
      // below 1.0.0). Switched ON in the demo so the whole flow can be explored.
      id: newId(),
      code: "klm",
      name: "KLM",
      enabled: true,
      sitePatterns: ["https://www.klm.com/*"],
      connectorMinVersion: "0.2.0",
      lastOkAt: null,
      lastErrorAt: null,
    },
  ];
}

/**
 * United's rules and the audit entries for them. The rules are made with the
 * same functions the rule editor uses, at the moments the changes "happened",
 * so the version history is real and undo works on it.
 */
function buildRulesWithHistory(
  now: Date,
  newId: () => Id,
  unitedId: Id,
  ownerId: Id,
): { rules: PriceRule[]; audit: AuditEntry[] } {
  const createdAt = new Date(daysAgo(now, RULES_CREATED_DAYS_AGO));
  // Two minutes apart, so the history has a clear order.
  const saverCreatedAt = new Date(createdAt.getTime() + 2 * MS_PER_MINUTE);
  const promoCreatedAt = new Date(createdAt.getTime() + 4 * MS_PER_MINUTE);
  const saverChangedAt = new Date(daysAgo(now, SAVER_RATE_CHANGED_DAYS_AGO));

  const at = (moment: Date): RuleChangeContext => ({ now: moment, userId: ownerId, newId });

  const defaultDraft: PriceRuleDraft = {
    airlineId: unitedId,
    match: { type: "default" },
    ratePerMile: DEFAULT_RATE,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
  };
  const saverDraft: PriceRuleDraft = {
    ...defaultDraft,
    match: { type: "label", labels: ["Saver"] },
    ratePerMile: SAVER_RATE_AT_FIRST,
  };
  const promoDraft: PriceRuleDraft = {
    ...defaultDraft,
    match: { type: "promo" },
    ratePerMile: PROMO_RATE,
  };

  const withDefault = createRule([], defaultDraft, at(createdAt));
  const withSaver = createRule(withDefault.rules, saverDraft, at(saverCreatedAt));
  const withPromo = createRule(withSaver.rules, promoDraft, at(promoCreatedAt));
  const withNewRate = reviseRule(
    withPromo.rules,
    withSaver.created.lineageId,
    { ...saverDraft, ratePerMile: SAVER_RATE_NOW },
    at(saverChangedAt),
  );

  const defaultTarget = ruleTarget(UNITED_NAME, withDefault.created.match);
  const saverTarget = ruleTarget(UNITED_NAME, withSaver.created.match);
  const promoTarget = ruleTarget(UNITED_NAME, withPromo.created.match);

  // Newest first, like the rest of the audit log.
  const audit: AuditEntry[] = [
    {
      id: newId(),
      userId: ownerId,
      action: "rule.updated",
      target: saverTarget,
      oldValue: ruleValues(withNewRate.previous),
      newValue: ruleValues(withNewRate.created),
      createdAt: saverChangedAt.toISOString(),
    },
    {
      id: newId(),
      userId: ownerId,
      action: "rule.created",
      target: promoTarget,
      oldValue: null,
      newValue: ruleValues(withPromo.created),
      createdAt: promoCreatedAt.toISOString(),
    },
    {
      id: newId(),
      userId: ownerId,
      action: "rule.created",
      target: saverTarget,
      oldValue: null,
      newValue: ruleValues(withSaver.created),
      createdAt: saverCreatedAt.toISOString(),
    },
    {
      id: newId(),
      userId: ownerId,
      action: "rule.created",
      target: defaultTarget,
      oldValue: null,
      newValue: ruleValues(withDefault.created),
      createdAt: createdAt.toISOString(),
    },
  ];

  return { rules: withNewRate.rules, audit };
}

/** Builds the complete starting state. Every timestamp is relative to `now`. */
export function buildSeed(now: Date, newId: () => Id): MockState {
  const users = buildUsers(now, newId);
  const owner = findUser(users, OWNER_EMAIL);
  const admin = findUser(users, ADMIN_EMAIL);
  const invited = findUser(users, INVITED_EMAIL);

  const airlines = buildAirlines(now, newId);
  const united = airlines[0];

  const { rules, audit: ruleAudit } = buildRulesWithHistory(now, newId, united.id, owner.id);
  const { searches, options } = buildSeedSearches(now, newId, users, united.id);

  // The oldest entry: the admin invited Jo, who has not accepted yet.
  const inviteEntry: AuditEntry = {
    id: newId(),
    userId: admin.id,
    action: "team.invited",
    target: invited.email,
    oldValue: null,
    newValue: invited.role,
    createdAt: invited.createdAt,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    session: null,
    users,
    airlines,
    rules,
    searches,
    options,
    settings: { ...SEED_SETTINGS },
    audit: [...ruleAudit, inviteEntry],
  };
}
