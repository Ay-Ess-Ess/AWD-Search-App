/**
 * Tests for the demo data source. They run it the way the screens do, through
 * the `DataSource` interface, with an in-memory storage, a clock the test
 * controls, no latency and predictable ids.
 */
import { describe, expect, it } from "vitest";
import type { AppErrorCode } from "@/core/errors";
import { addDays, formatTripRoute } from "@/core/format";
import { priceOption, selectRule } from "@/core/pricing";
import {
  CABINS,
  type Cabin,
  type Id,
  type PriceRuleDraft,
  type SavedOption,
  type Search,
  type SearchQuery,
  type TripLeg,
} from "@/core/types";
import type { DataSource, DemoPort } from "../ports";
import { simulateCapturedOptions } from "./capture";
import {
  createMemoryStorage,
  createMockDataSource,
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  type MockStorage,
} from "./index";

const OWNER = "owner@milepost.test";
const ADMIN = "admin@milepost.test";
const MEMBER = "sam@milepost.test";
/** A second member, who ran the newest seed search (LAX-SYD). */
const OTHER_MEMBER = "mira@milepost.test";
const INVITED = "jo@milepost.test";

/** Local noon, so "12 minutes ago" and "3 hours ago" are the same calendar day in any time zone. */
const START = new Date(2026, 10, 13, 12, 0, 0);

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;

const SEED_OPTION_COUNT = 13;
const SEED_SEARCH_COUNT = 5;
/** How many of the seed searches are Sam's (MEMBER). */
const SEED_SEARCHES_BY_MEMBER = 2;

interface TestSetup {
  source: DataSource;
  demo: DemoPort;
  storage: MockStorage;
  now(): Date;
  /** Moves the test clock forward. */
  advance(minutes: number): void;
}

function setup(
  storage: MockStorage = createMemoryStorage(),
  idPrefix = "id",
  startAt = START,
): TestSetup {
  let current = startAt;
  let counter = 0;
  const source = createMockDataSource({
    storage,
    now: () => current,
    latencyMs: 0,
    newId: () => {
      counter += 1;
      // Padded so that ids sort in the order they were made.
      return `${idPrefix}-${String(counter).padStart(5, "0")}`;
    },
  });
  if (source.demo === undefined) throw new Error("The mock data source must have demo controls.");
  return {
    source,
    demo: source.demo,
    storage,
    now: () => current,
    advance: (minutes) => {
      current = new Date(current.getTime() + minutes * MS_PER_MINUTE);
    },
  };
}

async function setupSignedIn(email: string): Promise<TestSetup> {
  const test = setup();
  await test.source.auth.signIn(email, DEMO_PASSWORD);
  return test;
}

async function expectCode(promise: Promise<unknown>, code: AppErrorCode): Promise<void> {
  await expect(promise).rejects.toMatchObject({ name: "AppError", code });
}

async function unitedOf(source: DataSource) {
  const airlines = await source.airlines.list();
  const united = airlines.find((airline) => airline.code === "united");
  if (united === undefined) throw new Error("United is missing from the seed.");
  return united;
}

async function userByEmail(source: DataSource, email: string) {
  const users = await source.team.list();
  const user = users.find((candidate) => candidate.email === email);
  if (user === undefined) throw new Error(`${email} is missing from the team.`);
  return user;
}

/** The current "Saver" label rule of United. */
async function saverRuleOf(test: TestSetup) {
  const rules = await test.source.rules.list();
  const united = await unitedOf(test.source);
  const rule = selectRule(
    rules,
    { airlineId: united.id, cabin: "business", awardLabel: "Saver Award" },
    test.now(),
  );
  if (rule === null) throw new Error("The Saver rule is missing from the seed.");
  return rule;
}

function draftWithRate(rule: PriceRuleDraft, ratePerMile: number): PriceRuleDraft {
  return {
    airlineId: rule.airlineId,
    match: rule.match,
    ratePerMile,
    addTaxes: rule.addTaxes,
    rounding: rule.rounding,
    currency: rule.currency,
  };
}

/** Options without the fields that differ between two data sources. */
function withoutIds(options: SavedOption[]) {
  return options.map((option) => ({ ...option, id: "", searchId: "", seenBy: "" }));
}

describe("signing in", () => {
  it("signs an active account in, whatever the case of the email", async () => {
    const { source } = setup();
    expect(await source.auth.getSession()).toBeNull();

    const session = await source.auth.signIn("Owner@Milepost.TEST", DEMO_PASSWORD);
    expect(session.user).toMatchObject({ email: OWNER, role: "owner", name: "Alex Morgan" });
    expect(await source.auth.getSession()).toEqual(session);
  });

  it("lists exactly the accounts that can sign in", async () => {
    expect(DEMO_ACCOUNTS.map((account) => account.email)).toEqual([
      OWNER,
      ADMIN,
      MEMBER,
      "mira@milepost.test",
    ]);
    for (const account of DEMO_ACCOUNTS) {
      const { source } = setup();
      const session = await source.auth.signIn(account.email, DEMO_PASSWORD);
      expect(session.user.role).toBe(account.role);
    }
  });

  it("rejects a wrong password and an unknown email", async () => {
    const { source } = setup();
    await expectCode(source.auth.signIn(OWNER, "wrong"), "invalid_credentials");
    await expectCode(
      source.auth.signIn("nobody@milepost.test", DEMO_PASSWORD),
      "invalid_credentials",
    );
    expect(await source.auth.getSession()).toBeNull();
  });

  it("does not let an invited person sign in", async () => {
    const { source } = setup();
    await expectCode(source.auth.signIn(INVITED, DEMO_PASSWORD), "invalid_credentials");
  });

  it("rejects every other call while nobody is signed in", async () => {
    const { source, demo } = setup();
    await expectCode(source.airlines.list(), "unauthenticated");
    await expectCode(source.rules.list(), "unauthenticated");
    await expectCode(source.searches.list(), "unauthenticated");
    await expectCode(source.options.list(), "unauthenticated");
    await expectCode(source.settings.get(), "unauthenticated");
    await expectCode(source.team.list(), "unauthenticated");
    await expectCode(source.audit.list(), "unauthenticated");
    await expectCode(source.extension.getStatus(), "unauthenticated");
    await expectCode(source.dashboard.getStats(), "unauthenticated");
    await expectCode(source.auth.signOut(), "unauthenticated");
    await expectCode(demo.reset(), "unauthenticated");
  });

  it("signs out", async () => {
    const { source } = await setupSignedIn(MEMBER);
    await source.auth.signOut();
    expect(await source.auth.getSession()).toBeNull();
    await expectCode(source.options.list(), "unauthenticated");
  });

  it("checks a new password with the same rule as the server (10 to 72 characters)", async () => {
    const { source } = await setupSignedIn(MEMBER);
    await expectCode(source.auth.changePassword("too-short"), "invalid_input");
    await expectCode(source.auth.changePassword("x".repeat(73)), "invalid_input");
    await expect(source.auth.changePassword("long-enough-1")).resolves.toBeUndefined();

    await source.auth.signOut();
    await expectCode(source.auth.changePassword("long-enough-1"), "unauthenticated");
  });
});

describe("airlines", () => {
  it("does not let a member switch an airline", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const united = await unitedOf(source);
    await expectCode(source.airlines.setEnabled(united.id, false), "forbidden");
    expect((await unitedOf(source)).enabled).toBe(true);
  });

  it("lets an admin switch an airline and logs it", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const united = await unitedOf(source);
    const admin = await userByEmail(source, ADMIN);
    const entriesBefore = (await source.audit.list()).length;

    const changed = await source.airlines.setEnabled(united.id, false);
    expect(changed.enabled).toBe(false);
    expect((await unitedOf(source)).enabled).toBe(false);

    const audit = await source.audit.list();
    expect(audit).toHaveLength(entriesBefore + 1);
    expect(audit[0]).toMatchObject({
      userId: admin.id,
      action: "airline.disabled",
      target: "United",
      oldValue: "on",
      newValue: "off",
    });

    // Switching to the state it already has is not a change.
    await source.airlines.setEnabled(united.id, false);
    expect(await source.audit.list()).toHaveLength(entriesBefore + 1);

    await expectCode(source.airlines.setEnabled("no-such-airline", true), "not_found");
  });
});

describe("seed data", () => {
  it("prices the two reference options exactly", async () => {
    const test = await setupSignedIn(MEMBER);
    const options = await test.source.options.list();
    const rules = await test.source.rules.list();
    expect(options).toHaveLength(SEED_OPTION_COUNT);

    const price = (flight: string, cabin: SavedOption["cabin"]) => {
      const option = options.find(
        (candidate) => candidate.flightNumbers[0] === flight && candidate.cabin === cabin,
      );
      if (option === undefined) throw new Error(`${flight} is missing from the seed.`);
      return priceOption(
        {
          miles: option.miles,
          taxes: option.taxes,
          taxesCurrency: option.taxesCurrency,
          passengers: 1,
        },
        { airlineId: option.airlineId, cabin: option.cabin, awardLabel: option.awardLabel },
        rules,
        test.now(),
      );
    };

    expect(price("UA 110", "business")).toMatchObject({ status: "priced", total: 1445.6 });
    expect(price("UA 1234", "economy")).toMatchObject({ status: "priced", total: 485.6 });
  });

  it("starts with searches newest first, flight dates in the future and a matching audit log", async () => {
    const test = await setupSignedIn(OWNER);
    const searches = await test.source.searches.list();
    expect(searches.map((search) => formatTripRoute(search))).toEqual([
      "LAX → SYD",
      "EWR ⇄ LHR",
      "ORD → DEN",
      "IAD → FRA → ATH → IAD",
      "SFO → NRT",
    ]);
    expect(searches.map((search) => search.tripType)).toEqual([
      "one_way",
      "round_trip",
      "one_way",
      "multi_city",
      "one_way",
    ]);
    for (const search of searches) {
      for (const leg of search.legs) {
        expect(Date.parse(`${leg.date}T00:00:00`)).toBeGreaterThan(test.now().getTime());
      }
    }

    const audit = await test.source.audit.list();
    expect(audit.map((entry) => entry.action)).toEqual([
      "rule.updated",
      "rule.created",
      "rule.created",
      "team.invited",
    ]);
    expect(audit[0]).toMatchObject({
      target: "United · label Saver",
      oldValue: "0.017 per mile · taxes added · rounded to 0.01 · USD",
      newValue: "0.018 per mile · taxes added · rounded to 0.01 · USD",
    });
    expect(audit[2].target).toBe("United · all awards");
    expect(audit[3]).toMatchObject({ target: INVITED, oldValue: null, newValue: "member" });
  });
});

describe("pricing rules", () => {
  it("shows a rate change in the next list and logs it", async () => {
    const test = await setupSignedIn(ADMIN);
    const saver = await saverRuleOf(test);
    expect(saver.ratePerMile).toBe(0.018);

    test.advance(1);
    const revised = await test.source.rules.revise(saver.lineageId, draftWithRate(saver, 0.02));
    expect(revised).toMatchObject({ lineageId: saver.lineageId, ratePerMile: 0.02 });

    expect((await saverRuleOf(test)).ratePerMile).toBe(0.02);
    const audit = await test.source.audit.list();
    expect(audit[0]).toMatchObject({
      action: "rule.updated",
      target: "United · label Saver",
      oldValue: "0.018 per mile · taxes added · rounded to 0.01 · USD",
      newValue: "0.02 per mile · taxes added · rounded to 0.01 · USD",
    });
  });

  it("does not let a member change rules", async () => {
    const test = await setupSignedIn(MEMBER);
    const saver = await saverRuleOf(test);
    await expectCode(
      test.source.rules.revise(saver.lineageId, draftWithRate(saver, 0.02)),
      "forbidden",
    );
    await expectCode(test.source.rules.create(draftWithRate(saver, 0.02)), "forbidden");
    await expectCode(test.source.rules.remove(saver.lineageId), "forbidden");
    await expectCode(test.source.rules.undo(saver.lineageId), "forbidden");
  });

  it("rejects a second rule for the same target", async () => {
    const test = await setupSignedIn(ADMIN);
    const united = await unitedOf(test.source);
    const base = {
      airlineId: united.id,
      ratePerMile: 0.02,
      addTaxes: true,
      rounding: 0.01,
      currency: "USD",
    } as const;

    await expectCode(test.source.rules.create({ ...base, match: { type: "default" } }), "conflict");
    await expectCode(
      test.source.rules.create({ ...base, match: { type: "label", labels: [" saver "] } }),
      "conflict",
    );

    const cabinRule = await test.source.rules.create({
      ...base,
      match: { type: "cabin", cabin: "business" },
    });
    expect((await test.source.audit.list())[0]).toMatchObject({
      action: "rule.created",
      target: "United · Business cabin",
      oldValue: null,
      newValue: "0.02 per mile · taxes added · rounded to 0.01 · USD",
    });

    // Editing the cabin rule so that it targets what the Saver rule targets clashes too.
    test.advance(1);
    await expectCode(
      test.source.rules.revise(cabinRule.lineageId, {
        ...base,
        match: { type: "label", labels: ["Saver"] },
      }),
      "conflict",
    );
  });

  it("rejects a draft that makes no sense", async () => {
    const test = await setupSignedIn(ADMIN);
    const united = await unitedOf(test.source);
    const base = { airlineId: united.id, addTaxes: true, rounding: 0.01, currency: "USD" } as const;
    await expectCode(
      test.source.rules.create({
        ...base,
        ratePerMile: -1,
        match: { type: "cabin", cabin: "first" },
      }),
      "invalid_input",
    );
    await expectCode(
      test.source.rules.create({
        ...base,
        ratePerMile: 0.02,
        match: { type: "label", labels: ["  "] },
      }),
      "invalid_input",
    );
    await expectCode(
      test.source.rules.create({
        ...base,
        airlineId: "no-such-airline",
        ratePerMile: 0.02,
        match: { type: "default" },
      }),
      "not_found",
    );
  });

  it("undoes the latest change", async () => {
    const test = await setupSignedIn(ADMIN);
    const saver = await saverRuleOf(test);

    test.advance(1);
    await test.source.rules.revise(saver.lineageId, draftWithRate(saver, 0.02));
    test.advance(1);
    await test.source.rules.undo(saver.lineageId);

    expect((await saverRuleOf(test)).ratePerMile).toBe(0.018);
    expect((await test.source.audit.list())[0]).toMatchObject({
      action: "rule.undone",
      target: "United · label Saver",
      oldValue: "0.02 per mile · taxes added · rounded to 0.01 · USD",
      newValue: "0.018 per mile · taxes added · rounded to 0.01 · USD",
    });
  });

  it("removes a rule, brings it back with undo, and never removes the default rule", async () => {
    const test = await setupSignedIn(ADMIN);
    const united = await unitedOf(test.source);
    const saver = await saverRuleOf(test);
    const rules = await test.source.rules.list();
    const defaultRule = rules.find((rule) => rule.match.type === "default");
    if (defaultRule === undefined) throw new Error("The default rule is missing from the seed.");

    await expectCode(test.source.rules.remove(defaultRule.lineageId), "forbidden");
    await expectCode(test.source.rules.remove("no-such-rule"), "not_found");

    test.advance(1);
    await test.source.rules.remove(saver.lineageId);
    expect((await test.source.audit.list())[0]).toMatchObject({
      action: "rule.removed",
      target: "United · label Saver",
      oldValue: "0.018 per mile · taxes added · rounded to 0.01 · USD",
      newValue: null,
    });
    // Saver awards now fall back to the default rule.
    const subject = { airlineId: united.id, cabin: "business", awardLabel: "Saver Award" } as const;
    expect(selectRule(await test.source.rules.list(), subject, test.now())?.ratePerMile).toBe(
      0.016,
    );
    await expectCode(test.source.rules.remove(saver.lineageId), "not_found");

    test.advance(1);
    await test.source.rules.undo(saver.lineageId);
    expect((await saverRuleOf(test)).ratePerMile).toBe(0.018);
    expect((await test.source.audit.list())[0]).toMatchObject({
      action: "rule.undone",
      oldValue: null,
    });
  });
});

describe("settings", () => {
  it("writes one audit entry per changed field and none for unchanged ones", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const entriesBefore = (await source.audit.list()).length;

    const updated = await source.settings.update({
      saveOptions: false,
      retentionDays: 30, // unchanged
      bannerText: "Maintenance tonight",
      overlayMessage: "", // unchanged
    });
    expect(updated).toMatchObject({
      saveOptions: false,
      retentionDays: 30,
      bannerText: "Maintenance tonight",
    });
    expect(await source.settings.get()).toEqual(updated);

    const audit = await source.audit.list();
    expect(audit).toHaveLength(entriesBefore + 2);
    const newEntries = audit.slice(0, 2).map((entry) => ({
      action: entry.action,
      target: entry.target,
      oldValue: entry.oldValue,
      newValue: entry.newValue,
    }));
    expect(newEntries).toContainEqual({
      action: "settings.updated",
      target: "Save viewed options",
      oldValue: "on",
      newValue: "off",
    });
    expect(newEntries).toContainEqual({
      action: "settings.updated",
      target: "Notice banner",
      oldValue: "",
      newValue: "Maintenance tonight",
    });

    await source.settings.update({ retentionDays: 14, minExtensionVersion: "1.0.0" });
    expect((await source.audit.list())[0]).toMatchObject({
      target: "Days to keep options",
      oldValue: "30",
      newValue: "14",
    });
    expect(await source.audit.list()).toHaveLength(entriesBefore + 3);
  });

  it("lets a member read settings but not change them", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const before = await source.settings.get();
    await expectCode(source.settings.update({ saveOptions: false }), "forbidden");
    await expectCode(source.settings.update({ bannerText: "Hello" }), "forbidden");
    expect(await source.settings.get()).toEqual(before);
  });

  it("rejects an impossible retention period without changing anything", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const before = await source.settings.get();
    await expectCode(
      source.settings.update({ bannerText: "Hello", retentionDays: 0 }),
      "invalid_input",
    );
    expect(await source.settings.get()).toEqual(before);
  });

  it("rejects the values the forms would refuse as well", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const before = await source.settings.get();
    await expectCode(source.settings.update({ bannerText: "x".repeat(281) }), "invalid_input");
    await expectCode(source.settings.update({ minExtensionVersion: "2" }), "invalid_input");
    await expectCode(
      source.settings.update({ extensionDownloadUrl: "http://example.com/extension.zip" }),
      "invalid_input",
    );
    expect(await source.settings.get()).toEqual(before);
  });
});

describe("team", () => {
  it("lets an admin invite members only, and an owner invite admins", async () => {
    const adminTest = await setupSignedIn(ADMIN);
    const { user: invited, startingPassword } = await adminTest.source.team.invite({
      email: "New.Person@milepost.test",
      name: "Robin Vale",
      role: "member",
    });
    // The demo has no passwords to hand over.
    expect(startingPassword).toBeNull();
    expect(invited).toMatchObject({
      email: "new.person@milepost.test",
      role: "member",
      status: "invited",
    });
    expect((await adminTest.source.audit.list())[0]).toMatchObject({
      action: "team.invited",
      target: "new.person@milepost.test",
      oldValue: null,
      newValue: "member",
    });

    const anotherAdmin = { email: "lee@milepost.test", name: "Lee Okafor", role: "admin" } as const;
    await expectCode(adminTest.source.team.invite(anotherAdmin), "forbidden");
    await expectCode(
      adminTest.source.team.invite({ ...anotherAdmin, role: "owner" }),
      "invalid_input",
    );
    await expectCode(
      adminTest.source.team.invite({
        email: "SAM@milepost.test",
        name: "Sam Again",
        role: "member",
      }),
      "conflict",
    );
    await expectCode(
      adminTest.source.auth.signIn(invited.email, DEMO_PASSWORD),
      "invalid_credentials",
    );

    const ownerTest = await setupSignedIn(OWNER);
    expect((await ownerTest.source.team.invite(anotherAdmin)).user).toMatchObject({
      role: "admin",
      status: "invited",
    });
    await expectCode(
      ownerTest.source.team.invite({ ...anotherAdmin, role: "owner" }),
      "invalid_input",
    );
  });

  it("does not let a member manage the team", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const mira = await userByEmail(source, "mira@milepost.test");
    await expectCode(
      source.team.invite({ email: "x@milepost.test", name: "Kit Lane", role: "member" }),
      "forbidden",
    );
    await expectCode(source.team.remove(mira.id), "forbidden");
    await expectCode(source.team.resetPassword(mira.id), "forbidden");
    await expectCode(source.team.setRole(mira.id, "admin"), "forbidden");
  });

  it("only lets an owner change roles, and never their own", async () => {
    const adminTest = await setupSignedIn(ADMIN);
    const sam = await userByEmail(adminTest.source, MEMBER);
    await expectCode(adminTest.source.team.setRole(sam.id, "admin"), "forbidden");

    const { source } = await setupSignedIn(OWNER);
    const owner = await userByEmail(source, OWNER);
    const member = await userByEmail(source, MEMBER);
    await expectCode(source.team.setRole(owner.id, "admin"), "forbidden");
    await expectCode(source.team.setRole("no-such-user", "admin"), "not_found");

    const promoted = await source.team.setRole(member.id, "admin");
    expect(promoted.role).toBe("admin");
    expect((await source.audit.list())[0]).toMatchObject({
      action: "team.role_changed",
      target: MEMBER,
      oldValue: "member",
      newValue: "admin",
    });
  });

  it("protects owners, admins and yourself from removal", async () => {
    const test = await setupSignedIn(OWNER);
    const { source } = test;
    const owner = await userByEmail(source, OWNER);
    const admin = await userByEmail(source, ADMIN);
    const sam = await userByEmail(source, MEMBER);
    const mira = await userByEmail(source, "mira@milepost.test");

    // Nobody removes themselves.
    await expectCode(source.team.remove(owner.id), "forbidden");
    await expectCode(source.team.remove("no-such-user"), "not_found");

    // Sam becomes a second admin; Dana (an admin) may not remove another admin or an owner.
    await source.team.setRole(sam.id, "admin");
    await source.auth.signOut();
    await source.auth.signIn(ADMIN, DEMO_PASSWORD);
    await expectCode(source.team.remove(sam.id), "forbidden");
    await expectCode(source.team.remove(owner.id), "forbidden");
    await expectCode(source.team.remove(admin.id), "forbidden");

    // An admin can remove a member.
    await source.team.remove(mira.id);
    expect((await source.audit.list())[0]).toMatchObject({
      action: "team.removed",
      target: "mira@milepost.test",
      oldValue: "member",
      newValue: null,
    });
    expect((await source.team.list()).some((user) => user.id === mira.id)).toBe(false);

    // The owner can remove an admin, but not another owner.
    await source.auth.signOut();
    await source.auth.signIn(OWNER, DEMO_PASSWORD);
    await source.team.remove(sam.id);
    await source.team.setRole(admin.id, "owner");
    await expectCode(source.team.remove(admin.id), "forbidden");
  });

  it("does not let a removed person sign in again", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const sam = await userByEmail(source, MEMBER);
    await source.team.remove(sam.id);
    await source.auth.signOut();
    await expectCode(source.auth.signIn(MEMBER, DEMO_PASSWORD), "invalid_credentials");
  });

  it("logs a password reset without values", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const sam = await userByEmail(source, MEMBER);
    expect(await source.team.resetPassword(sam.id)).toEqual({ startingPassword: null });
    expect((await source.audit.list())[0]).toMatchObject({
      action: "team.password_reset",
      target: MEMBER,
      oldValue: null,
      newValue: null,
    });
    await expectCode(source.team.resetPassword("no-such-user"), "not_found");
  });
});

describe("saved options", () => {
  it("clears all options and logs how many were deleted", async () => {
    const { source } = await setupSignedIn(ADMIN);
    expect(await source.options.clearAll()).toEqual({ deleted: SEED_OPTION_COUNT });
    expect(await source.options.list()).toEqual([]);
    expect((await source.audit.list())[0]).toMatchObject({
      action: "options.cleared",
      oldValue: String(SEED_OPTION_COUNT),
      newValue: null,
    });
    // Searches stay: they are still listed under "recent searches".
    expect(await source.searches.list()).toHaveLength(SEED_SEARCH_COUNT);
  });

  it("does not let a member clear options", async () => {
    const { source } = await setupSignedIn(MEMBER);
    await expectCode(source.options.clearAll(), "forbidden");
    expect(await source.options.list()).toHaveLength(SEED_OPTION_COUNT);
  });
});

describe("searches", () => {
  it("records a search for the signed-in user, newest first", async () => {
    const test = await setupSignedIn(MEMBER);
    const united = await unitedOf(test.source);
    const sam = await userByEmail(test.source, MEMBER);

    test.advance(1);
    const created = await test.source.searches.create({
      airlineId: united.id,
      tripType: "one_way",
      legs: [{ origin: "DEN", destination: "HNL", date: "2027-02-01", cabin: "economy" }],
      passengers: 2,
    });
    expect(created).toMatchObject({
      userId: sam.id,
      airlineId: united.id,
      tripType: "one_way",
      legs: [{ origin: "DEN", destination: "HNL" }],
      passengers: 2,
    });
    expect(created.createdAt).toBe(test.now().toISOString());

    // A member only gets their own searches back.
    const searches = await test.source.searches.list();
    expect(searches).toHaveLength(SEED_SEARCHES_BY_MEMBER + 1);
    expect(searches[0]).toEqual(created);

    await expectCode(
      test.source.searches.create({ ...created, airlineId: "no-such-airline" }),
      "not_found",
    );
    await expectCode(test.source.searches.create({ ...created, passengers: 0 }), "invalid_input");
  });

  it("gives admins the whole team's history and members only their own", async () => {
    const admin = await setupSignedIn(ADMIN);
    const all = await admin.source.searches.list();
    expect(all).toHaveLength(SEED_SEARCH_COUNT);
    expect(new Set(all.map((search) => search.userId)).size).toBe(3);

    const member = await setupSignedIn(MEMBER);
    const sam = await userByEmail(member.source, MEMBER);
    const own = await member.source.searches.list();
    expect(own).toHaveLength(SEED_SEARCHES_BY_MEMBER);
    expect(own.every((search) => search.userId === sam.id)).toBe(true);
  });

  it("records a round trip and a multi-city trip with all their flights", async () => {
    const test = await setupSignedIn(MEMBER);
    const united = await unitedOf(test.source);

    const roundTrip: SearchQuery = {
      tripType: "round_trip",
      legs: [
        { origin: "DEN", destination: "HNL", date: "2027-02-01", cabin: "economy" },
        { origin: "HNL", destination: "DEN", date: "2027-02-08", cabin: "business" },
      ],
      passengers: 2,
    };
    // Five flights, the most a multi-city trip can have: two on the same day,
    // and one that leaves from another airport than the one before landed at.
    const multiCity: SearchQuery = {
      tripType: "multi_city",
      legs: [
        { origin: "SFO", destination: "NRT", date: "2027-03-01", cabin: "business" },
        { origin: "NRT", destination: "SIN", date: "2027-03-05", cabin: "economy" },
        { origin: "SIN", destination: "BKK", date: "2027-03-05", cabin: "economy" },
        { origin: "HKG", destination: "ICN", date: "2027-03-10", cabin: "premium_economy" },
        { origin: "ICN", destination: "SFO", date: "2027-03-15", cabin: "first" },
      ],
      passengers: 1,
    };

    test.advance(1);
    const createdRoundTrip = await test.source.searches.create({
      ...roundTrip,
      airlineId: united.id,
    });
    test.advance(1);
    const createdMultiCity = await test.source.searches.create({
      ...multiCity,
      airlineId: united.id,
    });

    expect(createdRoundTrip).toMatchObject({ ...roundTrip, airlineId: united.id });
    expect(createdRoundTrip.legs).toEqual(roundTrip.legs);
    expect(createdMultiCity).toMatchObject({ ...multiCity, airlineId: united.id });
    expect(createdMultiCity.legs).toEqual(multiCity.legs);

    const searches = await test.source.searches.list();
    expect(searches.slice(0, 2)).toEqual([createdMultiCity, createdRoundTrip]);
    expect(searches.slice(0, 2).map((search) => formatTripRoute(search))).toEqual([
      "SFO → NRT → SIN → BKK / HKG → ICN → SFO",
      "DEN ⇄ HNL",
    ]);
  });

  it("refuses trips whose flights do not fit the trip type", async () => {
    const test = await setupSignedIn(MEMBER);
    const united = await unitedOf(test.source);
    const flight = (origin: string, destination: string, date: string): TripLeg => ({
      origin,
      destination,
      date,
      cabin: "economy",
    });
    const tryTrip = (tripType: SearchQuery["tripType"], legs: TripLeg[]) =>
      test.source.searches.create({ airlineId: united.id, tripType, legs, passengers: 1 });

    // A round trip whose return flight does not fly back between the same two airports.
    await expectCode(
      tryTrip("round_trip", [
        flight("DEN", "HNL", "2027-02-01"),
        flight("HNL", "SFO", "2027-02-08"),
      ]),
      "invalid_input",
    );
    await expectCode(
      tryTrip("round_trip", [
        flight("DEN", "HNL", "2027-02-01"),
        flight("DEN", "HNL", "2027-02-08"),
      ]),
      "invalid_input",
    );

    // Flights out of date order, in a round trip and in a multi-city trip.
    await expectCode(
      tryTrip("round_trip", [
        flight("DEN", "HNL", "2027-02-08"),
        flight("HNL", "DEN", "2027-02-01"),
      ]),
      "invalid_input",
    );
    await expectCode(
      tryTrip("multi_city", [
        flight("SFO", "NRT", "2027-03-01"),
        flight("NRT", "SIN", "2027-03-10"),
        flight("SIN", "SFO", "2027-03-05"),
      ]),
      "invalid_input",
    );

    // A multi-city trip has two to five flights.
    await expectCode(tryTrip("multi_city", [flight("SFO", "NRT", "2027-03-01")]), "invalid_input");
    const sixFlights = [
      flight("SFO", "NRT", "2027-03-01"),
      flight("NRT", "SIN", "2027-03-02"),
      flight("SIN", "BKK", "2027-03-03"),
      flight("BKK", "HKG", "2027-03-04"),
      flight("HKG", "ICN", "2027-03-05"),
      flight("ICN", "SFO", "2027-03-06"),
    ];
    await expectCode(tryTrip("multi_city", sixFlights), "invalid_input");

    // A one-way trip has exactly one flight, a round trip exactly two.
    await expectCode(
      tryTrip("one_way", [flight("DEN", "HNL", "2027-02-01"), flight("HNL", "DEN", "2027-02-08")]),
      "invalid_input",
    );
    await expectCode(tryTrip("round_trip", [flight("DEN", "HNL", "2027-02-01")]), "invalid_input");
    await expectCode(tryTrip("one_way", []), "invalid_input");

    // Nothing refused was recorded.
    expect(await test.source.searches.list()).toHaveLength(SEED_SEARCHES_BY_MEMBER);

    // Only the sixth flight was too many: the first five make a trip that is accepted.
    test.advance(1);
    await tryTrip("multi_city", sixFlights.slice(0, 5));
    expect(await test.source.searches.list()).toHaveLength(SEED_SEARCHES_BY_MEMBER + 1);
  });
});

describe("extension status", () => {
  it("reports a ready extension as outdated when it is below the minimum version", async () => {
    const { source, demo } = await setupSignedIn(ADMIN);
    expect(await source.extension.getStatus()).toEqual({ state: "ready", version: "1.0.0" });

    await source.settings.update({ minExtensionVersion: "1.0.1" });
    expect(await source.extension.getStatus()).toEqual({ state: "outdated", version: "1.0.0" });

    // Only a ready extension can be outdated.
    await demo.setExtensionState("signed_out");
    expect(await source.extension.getStatus()).toEqual({ state: "signed_out", version: "1.0.0" });
    await demo.setExtensionState("not_installed");
    expect(await source.extension.getStatus()).toEqual({ state: "not_installed", version: null });

    // Versions are compared as numbers, part by part: 0.10.0 is below 1.0.0, and 1.10.0 is above it.
    await demo.setExtensionState("ready");
    await source.settings.update({ minExtensionVersion: "1.0.0" });
    expect((await source.extension.getStatus()).state).toBe("ready");
    await source.settings.update({ minExtensionVersion: "0.10.0" });
    expect((await source.extension.getStatus()).state).toBe("ready");
    await source.settings.update({ minExtensionVersion: "1.10.0" });
    expect((await source.extension.getStatus()).state).toBe("outdated");
  });
});

describe("dashboard", () => {
  it("counts today's and this week's searches", async () => {
    const { source } = await setupSignedIn(ADMIN);
    // Searched 5 minutes, 12 minutes and 3 hours before local noon; the other
    // two 26 and 48 hours before, so still this week.
    expect(await source.dashboard.getStats()).toEqual({
      searchesToday: 3,
      searchesThisWeek: SEED_SEARCH_COUNT,
    });
  });

  it("is closed to members", async () => {
    const { source } = await setupSignedIn(MEMBER);
    await expectCode(source.dashboard.getStats(), "forbidden");
    await expectCode(source.audit.list(), "forbidden");
  });
});

describe("simulated capture", () => {
  async function captureForNewestSearch(test: TestSetup) {
    const [newest] = await test.source.searches.list();
    const result = await test.demo.simulateCapture(newest.id);
    const options = await test.source.options.list();
    return {
      result,
      search: newest,
      options: options.filter((option) => option.searchId === newest.id),
    };
  }

  it("adds four to six plausible options, the same ones every time", async () => {
    const first = await setupSignedIn(OTHER_MEMBER);
    first.advance(2);
    const mira = await userByEmail(first.source, OTHER_MEMBER);
    const { result, search, options } = await captureForNewestSearch(first);

    expect(search).toMatchObject({
      tripType: "one_way",
      legs: [{ origin: "LAX", destination: "SYD" }],
    });
    expect(result.saved).toBeGreaterThanOrEqual(4);
    expect(result.saved).toBeLessThanOrEqual(6);
    expect(options).toHaveLength(result.saved);
    expect(await first.source.options.list()).toHaveLength(SEED_OPTION_COUNT + result.saved);

    for (const option of options) {
      expect(option.flightNumbers[0]).toMatch(/^UA \d{3,4}$/);
      expect(option.flightNumbers).toHaveLength(option.stops + 1);
      expect(option.stopAirports).toHaveLength(option.stops);
      expect(option.operatingAirlines[0]).toBe("United");
      expect([null, "Saver Award"]).toContain(option.awardLabel);
      expect(option.miles).toBeGreaterThanOrEqual(12_500);
      expect(option.miles).toBeLessThanOrEqual(200_000);
      expect(option).toMatchObject({
        origin: "LAX",
        destination: "SYD",
        taxes: 5.6,
        taxesCurrency: "USD",
        seenBy: mira.id,
        seenAt: first.now().toISOString(),
        airlineId: search.airlineId,
      });
      expect(option.departsAt.startsWith(search.legs[0].date)).toBe(true);
      expect(option.arrivesAt > option.departsAt).toBe(true);
    }
    // The searched cabin comes first, and at least one option connects through a hub.
    expect(options[0].cabin).toBe("business");
    const connecting = options.filter((option) => option.stops === 1);
    expect(connecting.length).toBeGreaterThanOrEqual(1);
    expect(connecting[0].operatingAirlines).toHaveLength(2);
    expect(["LAX", "SYD"]).not.toContain(connecting[0].stopAirports[0]);

    expect((await unitedOf(first.source)).lastOkAt).toBe(first.now().toISOString());

    // A second data source with the same ids invents exactly the same flights.
    const second = await setupSignedIn(OTHER_MEMBER);
    second.advance(2);
    const repeat = await captureForNewestSearch(second);
    expect(withoutIds(repeat.options)).toEqual(withoutIds(options));

    // Reading the same page again replaces the options instead of doubling them.
    const again = await captureForNewestSearch(first);
    expect(again.result.saved).toBe(result.saved);
    expect(withoutIds(again.options)).toEqual(withoutIds(options));

    await expectCode(first.demo.simulateCapture("no-such-search"), "not_found");
  });

  it("saves options for every flight of a round trip", async () => {
    const test = await setupSignedIn(MEMBER);
    test.advance(2);
    const roundTrip = (await test.source.searches.list()).find(
      (search) => search.tripType === "round_trip",
    );
    if (roundTrip === undefined) throw new Error("The seed round trip is missing.");
    const [outbound, back] = roundTrip.legs;
    expect(formatTripRoute(roundTrip)).toBe("EWR ⇄ LHR");
    expect(back).toMatchObject({ origin: "LHR", destination: "EWR" });

    const { saved } = await test.demo.simulateCapture(roundTrip.id);
    const allOptions = await test.source.options.list();
    const options = allOptions.filter((option) => option.searchId === roundTrip.id);
    expect(options).toHaveLength(saved);
    // The five seed options of the outbound flight were replaced, not kept beside the new ones.
    expect(allOptions).toHaveLength(SEED_OPTION_COUNT - 5 + saved);

    const onFlight = (leg: TripLeg) =>
      options.filter(
        (option) => option.origin === leg.origin && option.destination === leg.destination,
      );
    const outboundOptions = onFlight(outbound);
    const backOptions = onFlight(back);
    // Every option belongs to one of the two flights.
    expect(outboundOptions.length + backOptions.length).toBe(options.length);

    for (const [leg, legOptions] of [
      [outbound, outboundOptions],
      [back, backOptions],
    ] as const) {
      expect(legOptions.length).toBeGreaterThanOrEqual(4);
      expect(legOptions.length).toBeLessThanOrEqual(6);
      // The searched cabin of that flight comes first.
      expect(legOptions[0].cabin).toBe(leg.cabin);
      for (const option of legOptions) {
        expect(option.departsAt.startsWith(`${leg.date}T`)).toBe(true);
      }
    }

    // The outbound flight finds the same options a one-way search with the same id would.
    const asOneWay: Search = { ...roundTrip, tripType: "one_way", legs: [outbound] };
    expect(outboundOptions).toMatchObject(simulateCapturedOptions(asOneWay, "united"));
  });

  it("saves nothing while saving is switched off", async () => {
    const test = await setupSignedIn(ADMIN);
    await test.source.settings.update({ saveOptions: false });
    const { result } = await captureForNewestSearch(test);
    expect(result).toEqual({ saved: 0 });
    expect(await test.source.options.list()).toHaveLength(SEED_OPTION_COUNT);
  });

  it("saves nothing for a switched-off airline", async () => {
    const test = await setupSignedIn(ADMIN);
    const united = await unitedOf(test.source);
    await test.source.airlines.setEnabled(united.id, false);
    test.advance(2);
    const { result } = await captureForNewestSearch(test);
    expect(result).toEqual({ saved: 0 });
    expect(await test.source.options.list()).toHaveLength(SEED_OPTION_COUNT);
    expect((await unitedOf(test.source)).lastOkAt).toBe(united.lastOkAt);
  });
});

describe("persistence", () => {
  it("keeps changes and the session for a second instance on the same storage", async () => {
    const storage = createMemoryStorage();
    const first = setup(storage, "a");
    await first.source.auth.signIn(ADMIN, DEMO_PASSWORD);
    const united = await unitedOf(first.source);
    await first.source.airlines.setEnabled(united.id, false);

    const second = setup(storage, "b");
    expect((await second.source.auth.getSession())?.user.email).toBe(ADMIN);
    expect((await unitedOf(second.source)).enabled).toBe(false);

    // Both instances are open at once, like two browser tabs: each sees the other's changes.
    await second.source.settings.update({ bannerText: "From the second tab" });
    expect((await first.source.settings.get()).bannerText).toBe("From the second tab");
    await first.source.airlines.setEnabled(united.id, true);
    expect(await second.source.settings.get()).toMatchObject({ bannerText: "From the second tab" });
    expect((await unitedOf(second.source)).enabled).toBe(true);
  });

  it("starts from the seed when the saved data is unreadable or from another version", async () => {
    for (const saved of ["not json", JSON.stringify({ schemaVersion: 999 }), "null"]) {
      const { source } = setup(createMemoryStorage(saved));
      await source.auth.signIn(MEMBER, DEMO_PASSWORD);
      expect(await source.options.list()).toHaveLength(SEED_OPTION_COUNT);
    }
  });

  it("keeps working in memory when storage fails", async () => {
    const brokenStorage: MockStorage = {
      read: () => {
        throw new Error("blocked");
      },
      write: () => {
        throw new Error("blocked");
      },
      clear: () => {
        throw new Error("blocked");
      },
    };
    const { source, demo } = setup(brokenStorage);
    await source.auth.signIn(ADMIN, DEMO_PASSWORD);
    await source.settings.update({ bannerText: "Still here" });
    expect((await source.settings.get()).bannerText).toBe("Still here");
    await demo.reset();
    expect((await source.settings.get()).bannerText).toBe("");
  });

  it("drops options past the retention period when the data is loaded", async () => {
    const storage = createMemoryStorage();
    const first = setup(storage, "a");
    // An admin, so the whole team's searches come back.
    await first.source.auth.signIn(ADMIN, DEMO_PASSWORD);

    // 28 days and one hour later the SFO-NRT rows (2 days old at the start)
    // are past the 30 days; the IAD-FRA rows (26 hours old) are not yet.
    const later = new Date(START.getTime() + (28 * MINUTES_PER_DAY + 60) * MS_PER_MINUTE);
    const second = setup(storage, "b", later);

    const options = await second.source.options.list();
    expect(options).toHaveLength(SEED_OPTION_COUNT - 3);
    expect(options.some((option) => option.destination === "NRT")).toBe(false);
    expect(options.some((option) => option.destination === "FRA" && option.origin === "IAD")).toBe(
      true,
    );

    // The old search went with its options; the search without options is recent enough to stay.
    const searches = await second.source.searches.list();
    expect(searches.map((search) => formatTripRoute(search))).toEqual([
      "LAX → SYD",
      "EWR ⇄ LHR",
      "ORD → DEN",
      "IAD → FRA → ATH → IAD",
    ]);
  });
});

describe("starting a session without a sign-in page", () => {
  it("signs in the owner when nobody is signed in, and keeps an existing session", async () => {
    const test = setup();
    expect(await test.source.auth.getSession()).toBeNull();

    const started = await test.demo.startSession();
    expect(started?.user.email).toBe(OWNER);
    expect((await test.source.auth.getSession())?.user.email).toBe(OWNER);

    await test.source.auth.signIn(ADMIN, DEMO_PASSWORD);
    expect((await test.demo.startSession())?.user.email).toBe(ADMIN);
  });
});

describe("demo reset", () => {
  it("restores the starting data and keeps the user signed in", async () => {
    const test = await setupSignedIn(ADMIN);
    const { source, demo } = test;
    const united = await unitedOf(source);
    await source.airlines.setEnabled(united.id, false);
    await source.options.clearAll();
    await source.settings.update({ bannerText: "Temporary" });
    await demo.setExtensionState("not_installed");

    test.advance(10);
    await demo.reset();

    expect((await source.auth.getSession())?.user.email).toBe(ADMIN);
    expect((await unitedOf(source)).enabled).toBe(true);
    expect(await source.options.list()).toHaveLength(SEED_OPTION_COUNT);
    expect((await source.settings.get()).bannerText).toBe("");
    expect(await source.extension.getStatus()).toEqual({ state: "ready", version: "1.0.0" });
    expect(await source.audit.list()).toHaveLength(4);

    // The reset is saved: a new instance on the same storage sees the fresh data.
    const reopened = setup(test.storage, "b", test.now());
    expect((await reopened.source.auth.getSession())?.user.email).toBe(ADMIN);
    expect(await reopened.source.options.list()).toHaveLength(SEED_OPTION_COUNT);
  });

  it("signs the user out when their account is not part of the starting data", async () => {
    const first = await setupSignedIn(MEMBER);

    // Rewrite the saved data so the signed-in account has an email the seed does not know.
    const savedText = first.storage.read();
    if (savedText === null) throw new Error("Nothing was saved.");
    const renamed = savedText.replaceAll(MEMBER, "guest@milepost.test");
    const { source, demo } = setup(createMemoryStorage(renamed), "b");
    expect((await source.auth.getSession())?.user.email).toBe("guest@milepost.test");

    await demo.reset();
    expect(await source.auth.getSession()).toBeNull();
    await expectCode(source.options.list(), "unauthenticated");
  });
});

// ---------------------------------------------------------------------------
// Edge cases: inputs and situations the screens should never produce, but a
// server has to survive anyway.
// ---------------------------------------------------------------------------

async function airlineByCode(source: DataSource, code: string) {
  const airlines = await source.airlines.list();
  const airline = airlines.find((candidate) => candidate.code === code);
  if (airline === undefined) throw new Error(`${code} is missing from the seed.`);
  return airline;
}

async function defaultRuleOfUnited(source: DataSource) {
  const united = await unitedOf(source);
  const rules = await source.rules.list();
  const rule = rules.find(
    (candidate) => candidate.airlineId === united.id && candidate.match.type === "default",
  );
  if (rule === undefined) throw new Error("The default rule is missing from the seed.");
  return rule;
}

/** The calendar day after "2026-12-04", worked out without the code under test. */
function nextDay(day: string): string {
  const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;
  return new Date(Date.parse(`${day}T00:00:00Z`) + MS_PER_DAY).toISOString().slice(0, 10);
}

describe("seed data in detail", () => {
  it("contains the people and the airlines of the demo", async () => {
    const { source } = await setupSignedIn(OWNER);

    const users = await source.team.list();
    expect(users.map((user) => [user.name, user.email, user.role, user.status])).toEqual([
      ["Alex Morgan", OWNER, "owner", "active"],
      ["Dana Petrescu", ADMIN, "admin", "active"],
      ["Sam Rivera", MEMBER, "member", "active"],
      ["Mira Chen", "mira@milepost.test", "member", "active"],
      ["Jo Park", INVITED, "member", "invited"],
    ]);
    for (const user of users) {
      const ageInDays =
        (START.getTime() - Date.parse(user.createdAt)) / (MINUTES_PER_DAY * MS_PER_MINUTE);
      expect(ageInDays).toBeGreaterThanOrEqual(30);
      expect(ageInDays).toBeLessThanOrEqual(60);
    }

    const airlines = await source.airlines.list();
    expect(airlines.map((airline) => [airline.code, airline.name, airline.enabled])).toEqual([
      ["united", "United", true],
      ["american", "American", false],
      ["aircanada", "Air Canada", false],
    ]);
    expect(airlines[0]).toMatchObject({
      sitePatterns: ["https://www.united.com/*/fsr/choose-flights*"],
      connectorMinVersion: "1.0.0",
      lastOkAt: new Date(START.getTime() - 12 * MS_PER_MINUTE).toISOString(),
      lastErrorAt: null,
    });
    expect(airlines[1]).toMatchObject({ lastOkAt: null, lastErrorAt: null });
    expect(airlines[2]).toMatchObject({ lastOkAt: null, lastErrorAt: null });

    expect(await source.settings.get()).toEqual({
      saveOptions: true,
      retentionDays: 30,
      bannerText: "",
      disclaimerText:
        "Milepost is a private viewing tool. It is not affiliated with any airline and does not book tickets.",
      minExtensionVersion: "1.0.0",
      extensionDownloadUrl: "",
      overlayMessage: "",
    });
  });

  it("contains every flight of the demo, attached to the right search", async () => {
    const { source } = await setupSignedIn(OWNER);
    const searches = await source.searches.list();
    const options = await source.options.list();
    const united = await unitedOf(source);

    const describeOption = (option: SavedOption) =>
      [
        option.flightNumbers.join("+"),
        option.cabin,
        option.awardLabel ?? "no label",
        option.miles,
        option.taxes,
      ].join(" | ");
    // Each seed search's first flight goes to another airport, so that airport names the search.
    const searchTo = (destination: string) => {
      const search = searches.find((candidate) => candidate.legs[0].destination === destination);
      if (search === undefined) throw new Error(`No search to ${destination} in the seed.`);
      return search;
    };
    const flightsOf = (destination: string) => {
      const search = searchTo(destination);
      return options.filter((option) => option.searchId === search.id).map(describeOption);
    };

    expect(flightsOf("LHR")).toEqual([
      "UA 110 | business | Saver Award | 80000 | 5.6",
      "UA 14 | business | no label | 155000 | 5.6",
      "UA 960+LH 902 | business | Saver Award | 88000 | 24.9",
      "UA 110 | premium_economy | Saver Award | 45000 | 5.6",
      "UA 110 | economy | Saver Award | 30000 | 5.6",
    ]);
    expect(flightsOf("DEN")).toEqual([
      "UA 1234 | economy | no label | 30000 | 5.6",
      "UA 2051 | economy | Saver Award | 12500 | 5.6",
      "UA 617 | first | no label | 42000 | 5.6",
    ]);
    expect(flightsOf("NRT")).toEqual([
      "UA 837 | business | Saver Award | 110000 | 5.6",
      "NH 107 | business | Saver Award | 121000 | 5.6",
      "UA 837 | economy | no label | 52500 | 5.6",
    ]);
    expect(flightsOf("FRA")).toEqual([
      "UA 989 | premium_economy | no label | 70000 | 5.6",
      "LH 419 | premium_economy | Saver Award | 55000 | 31.2",
    ]);
    expect(flightsOf("SYD")).toEqual([]);

    // Every option belongs to a search and repeats the facts of that search's
    // first flight: the seed has options for the first flight of each trip only.
    for (const option of options) {
      const search = searches.find((candidate) => candidate.id === option.searchId);
      if (search === undefined)
        throw new Error("An option points to a search that does not exist.");
      const [firstFlight] = search.legs;
      expect(option).toMatchObject({
        airlineId: united.id,
        origin: firstFlight.origin,
        destination: firstFlight.destination,
        seenBy: search.userId,
        seenAt: search.createdAt,
        taxesCurrency: "USD",
      });
      expect(option.departsAt.startsWith(`${firstFlight.date}T`)).toBe(true);
      expect(option.stopAirports).toHaveLength(option.stops);
      expect(option.flightNumbers).toHaveLength(option.stops + 1);
    }

    const toLondon = searchTo("LHR").legs[0];
    const toDenver = searchTo("DEN").legs[0];
    const toTokyo = searchTo("NRT").legs[0];
    expect(searchTo("NRT").passengers).toBe(2);
    // Sam's London trip is a round trip that flies back a week later.
    expect(searchTo("LHR").legs[1]).toEqual({
      origin: "LHR",
      destination: "EWR",
      date: addDays(toLondon.date, 7),
      cabin: "business",
    });

    const byFlight = (flight: string, cabin: Cabin) =>
      options.find((option) => option.flightNumbers[0] === flight && option.cabin === cabin);

    // An overnight flight arrives on the next calendar day; a short hop on the same day.
    expect(byFlight("UA 110", "business")).toMatchObject({
      departsAt: `${toLondon.date}T18:05`,
      arrivesAt: `${nextDay(toLondon.date)}T06:20`,
      stops: 0,
      operatingAirlines: ["United"],
      seatsLeft: 2,
    });
    expect(byFlight("UA 960", "business")).toMatchObject({
      departsAt: `${toLondon.date}T17:45`,
      arrivesAt: `${nextDay(toLondon.date)}T10:10`,
      stops: 1,
      stopAirports: ["FRA"],
      operatingAirlines: ["United", "Lufthansa"],
      seatsLeft: null,
    });
    expect(byFlight("UA 1234", "economy")).toMatchObject({
      departsAt: `${toDenver.date}T07:00`,
      arrivesAt: `${toDenver.date}T08:35`,
    });
    expect(byFlight("UA 837", "business")).toMatchObject({ seatsLeft: 4 });
    expect(byFlight("NH 107", "business")).toMatchObject({
      arrivesAt: `${nextDay(toTokyo.date)}T17:05`,
      operatingAirlines: ["ANA"],
    });
    expect(byFlight("LH 419", "premium_economy")).toMatchObject({
      operatingAirlines: ["Lufthansa"],
    });
  });
});

describe("pricing rules: edge cases", () => {
  it("never removes a default rule through undo", async () => {
    const test = await setupSignedIn(ADMIN);
    const defaultRule = await defaultRuleOfUnited(test.source);
    const rulesBefore = await test.source.rules.list();

    // The seed default rule has a single version, so undo would have to remove it.
    test.advance(1);
    await expectCode(test.source.rules.undo(defaultRule.lineageId), "forbidden");
    expect(await test.source.rules.list()).toEqual(rulesBefore);

    // A default rule that started as a cabin rule cannot be turned back either:
    // that would leave the airline without a default rule just the same.
    const american = await airlineByCode(test.source, "american");
    const base = {
      airlineId: american.id,
      ratePerMile: 0.012,
      addTaxes: true,
      rounding: 1,
      currency: "USD",
    } as const;
    const cabinRule = await test.source.rules.create({
      ...base,
      match: { type: "cabin", cabin: "first" },
    });
    test.advance(1);
    await test.source.rules.revise(cabinRule.lineageId, { ...base, match: { type: "default" } });
    test.advance(1);
    await expectCode(test.source.rules.undo(cabinRule.lineageId), "forbidden");

    await expectCode(test.source.rules.undo("no-such-rule"), "not_found");
  });

  it("lets undo take back a default rule's rate change", async () => {
    const test = await setupSignedIn(ADMIN);
    const defaultRule = await defaultRuleOfUnited(test.source);

    test.advance(1);
    await test.source.rules.revise(defaultRule.lineageId, draftWithRate(defaultRule, 0.02));
    test.advance(1);
    await test.source.rules.undo(defaultRule.lineageId);

    expect((await defaultRuleOfUnited(test.source)).ratePerMile).toBe(0.016);
    const united = await unitedOf(test.source);
    const subject = { airlineId: united.id, cabin: "economy", awardLabel: null } as const;
    expect(selectRule(await test.source.rules.list(), subject, test.now())?.ratePerMile).toBe(
      0.016,
    );
  });

  it("removes a brand-new cabin rule with undo, and brings it back with a second undo", async () => {
    const test = await setupSignedIn(ADMIN);
    const united = await unitedOf(test.source);
    const subject = { airlineId: united.id, cabin: "first", awardLabel: null } as const;

    test.advance(1);
    const cabinRule = await test.source.rules.create({
      airlineId: united.id,
      match: { type: "cabin", cabin: "first" },
      ratePerMile: 0.025,
      addTaxes: false,
      rounding: 5,
      currency: "USD",
    });
    expect(selectRule(await test.source.rules.list(), subject, test.now())?.ratePerMile).toBe(
      0.025,
    );

    test.advance(1);
    await test.source.rules.undo(cabinRule.lineageId);
    expect(selectRule(await test.source.rules.list(), subject, test.now())?.ratePerMile).toBe(
      0.016,
    );
    expect((await test.source.audit.list())[0]).toMatchObject({
      action: "rule.undone",
      target: "United · First cabin",
      oldValue: "0.025 per mile · taxes not added · rounded to 5 · USD",
      newValue: null,
    });

    test.advance(1);
    await test.source.rules.undo(cabinRule.lineageId);
    expect(selectRule(await test.source.rules.list(), subject, test.now())?.ratePerMile).toBe(
      0.025,
    );
  });

  it("refuses an undo that would bring back a duplicate rule", async () => {
    const test = await setupSignedIn(ADMIN);
    const saver = await saverRuleOf(test);

    test.advance(1);
    await test.source.rules.remove(saver.lineageId);
    test.advance(1);
    // The target is free again, so a new rule may take it.
    await test.source.rules.create(draftWithRate(saver, 0.019));
    test.advance(1);
    await expectCode(test.source.rules.undo(saver.lineageId), "conflict");
    expect((await saverRuleOf(test)).ratePerMile).toBe(0.019);
  });

  it("refuses edits that move a rule to another airline or take the default rule away", async () => {
    const test = await setupSignedIn(ADMIN);
    const saver = await saverRuleOf(test);
    const defaultRule = await defaultRuleOfUnited(test.source);
    const american = await airlineByCode(test.source, "american");
    const rulesBefore = await test.source.rules.list();

    test.advance(1);
    await expectCode(
      test.source.rules.revise(saver.lineageId, {
        ...draftWithRate(saver, 0.02),
        airlineId: american.id,
      }),
      "invalid_input",
    );
    await expectCode(
      test.source.rules.revise(defaultRule.lineageId, {
        ...draftWithRate(defaultRule, 0.02),
        match: { type: "cabin", cabin: "economy" },
      }),
      "forbidden",
    );
    await expectCode(
      test.source.rules.revise(saver.lineageId, draftWithRate(saver, Number.NaN)),
      "invalid_input",
    );
    await expectCode(
      test.source.rules.revise("no-such-rule", draftWithRate(saver, 0.02)),
      "not_found",
    );
    expect(await test.source.rules.list()).toEqual(rulesBefore);
  });

  it("keeps the old rate until a scheduled change starts", async () => {
    const test = await setupSignedIn(ADMIN);
    const saver = await saverRuleOf(test);

    test.advance(1);
    const tomorrow = new Date(test.now().getTime() + MINUTES_PER_DAY * MS_PER_MINUTE).toISOString();
    const scheduled = await test.source.rules.revise(saver.lineageId, {
      ...draftWithRate(saver, 0.02),
      effectiveFrom: tomorrow,
    });
    expect(scheduled.effectiveFrom).toBe(tomorrow);
    expect((await saverRuleOf(test)).ratePerMile).toBe(0.018);

    // The target stays taken while the change waits.
    await expectCode(test.source.rules.create(draftWithRate(saver, 0.03)), "conflict");

    test.advance(2 * MINUTES_PER_DAY);
    expect((await saverRuleOf(test)).ratePerMile).toBe(0.02);
  });
});

describe("searches: edge cases", () => {
  it("refuses a switched-off airline and days that do not exist", async () => {
    const test = await setupSignedIn(MEMBER);
    const united = await unitedOf(test.source);
    const american = await airlineByCode(test.source, "american");
    const flight: TripLeg = {
      origin: "DEN",
      destination: "HNL",
      date: "2027-02-01",
      cabin: "economy",
    };
    const query: SearchQuery & { airlineId: Id } = {
      airlineId: united.id,
      tripType: "one_way",
      legs: [flight],
      passengers: 1,
    };
    /** The one-way query with some details of its flight changed. */
    const withFlight = (changes: Partial<TripLeg>) => ({
      ...query,
      legs: [{ ...flight, ...changes }],
    });

    await expectCode(
      test.source.searches.create({ ...query, airlineId: american.id }),
      "forbidden",
    );
    for (const date of ["2027-02-30", "2027-13-01", "2027-00-10", "01/02/2027", "2027-2-1", ""]) {
      await expectCode(test.source.searches.create(withFlight({ date })), "invalid_input");
    }
    await expectCode(test.source.searches.create(withFlight({ origin: " " })), "invalid_input");
    await expectCode(test.source.searches.create({ ...query, passengers: 1.5 }), "invalid_input");
    expect(await test.source.searches.list()).toHaveLength(SEED_SEARCHES_BY_MEMBER);

    // 29 February exists in a leap year, and the capture can work with it.
    test.advance(1);
    const leapDay = await test.source.searches.create(withFlight({ date: "2028-02-29" }));
    const { saved } = await test.demo.simulateCapture(leapDay.id);
    expect(saved).toBeGreaterThanOrEqual(4);
  });
});

describe("settings: edge cases", () => {
  it("accepts an empty update from anyone and changes nothing", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const before = await source.settings.get();
    expect(await source.settings.update({})).toEqual(before);

    await source.auth.signOut();
    await source.auth.signIn(ADMIN, DEMO_PASSWORD);
    expect(await source.audit.list()).toHaveLength(4);
  });

  it("applies none of a mixed update when one value is refused", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const before = await source.settings.get();
    // A member holds neither permission, whichever group the fields belong to.
    await expectCode(
      source.settings.update({ retentionDays: 7, overlayMessage: "Hello" }),
      "forbidden",
    );
    expect(await source.settings.get()).toEqual(before);
  });
});

describe("returned data", () => {
  it("hands out copies, so editing a result never edits the stored data", async () => {
    const { source } = await setupSignedIn(MEMBER);

    const airlines = await source.airlines.list();
    airlines[0].name = "Changed";
    airlines.pop();
    const settings = await source.settings.get();
    settings.bannerText = "Changed";
    const session = await source.auth.getSession();
    if (session === null) throw new Error("Nobody is signed in.");
    session.user.role = "owner";

    const airlinesAgain = await source.airlines.list();
    expect(airlinesAgain).toHaveLength(3);
    expect(airlinesAgain[0].name).toBe("United");
    expect((await source.settings.get()).bannerText).toBe("");
    expect((await source.auth.getSession())?.user.role).toBe("member");
    await expectCode(source.audit.list(), "forbidden");
  });
});

describe("dashboard: edge cases", () => {
  it("counts only the searches made since local midnight", async () => {
    const justAfterMidnight = new Date(2026, 10, 13, 0, 3, 0);
    const test = setup(createMemoryStorage(), "id", justAfterMidnight);
    await test.source.auth.signIn(ADMIN, DEMO_PASSWORD);

    // The newest seed searches were made 5 and 12 minutes ago, which was yesterday.
    expect((await test.source.dashboard.getStats()).searchesToday).toBe(0);

    const united = await unitedOf(test.source);
    await test.source.searches.create({
      airlineId: united.id,
      tripType: "one_way",
      legs: [{ origin: "DEN", destination: "HNL", date: "2027-02-01", cabin: "economy" }],
      passengers: 1,
    });
    expect((await test.source.dashboard.getStats()).searchesToday).toBe(1);
  });
});

describe("simulated capture: many searches", () => {
  const MILES_LIMITS: Record<Cabin, { lowest: number; highest: number }> = {
    economy: { lowest: 12_500, highest: 45_000 },
    premium_economy: { lowest: 35_000, highest: 75_000 },
    business: { lowest: 60_000, highest: 160_000 },
    first: { lowest: 90_000, highest: 200_000 },
  };

  function searchNumber(number: number): Search {
    return {
      id: `search-${number}`,
      userId: "user-1",
      airlineId: "airline-1",
      createdAt: START.toISOString(),
      tripType: "one_way",
      // EWR is one of United's hubs: it must never show up as a stop on the way.
      legs: [
        {
          origin: "EWR",
          destination: "SFO",
          date: "2027-03-01",
          cabin: CABINS[number % CABINS.length],
        },
      ],
      passengers: 1,
    };
  }

  it("always invents four to six believable options", () => {
    const labelsSeen = new Set<string | null>();

    for (let number = 0; number < 200; number += 1) {
      const search = searchNumber(number);
      const options = simulateCapturedOptions(search, "united");

      expect(options.length).toBeGreaterThanOrEqual(4);
      expect(options.length).toBeLessThanOrEqual(6);
      expect(options[0].cabin).toBe(search.legs[0].cabin);
      expect(options.some((option) => option.stops === 1)).toBe(true);
      expect(simulateCapturedOptions(search, "united")).toEqual(options);

      for (const option of options) {
        labelsSeen.add(option.awardLabel);
        const limits = MILES_LIMITS[option.cabin];
        expect(option.miles).toBeGreaterThanOrEqual(limits.lowest);
        expect(option.miles).toBeLessThanOrEqual(limits.highest);
        expect(option.miles % 500).toBe(0);
        expect(option).toMatchObject({ taxes: 5.6, taxesCurrency: "USD" });

        expect(option.departsAt).toMatch(/^2027-03-01T([01]\d|2[0-3]):[0-5]\d$/);
        expect(option.arrivesAt).toMatch(/^2027-03-0[12]T([01]\d|2[0-3]):[0-5]\d$/);
        expect(option.arrivesAt > option.departsAt).toBe(true);

        expect(option.stops).toBeLessThanOrEqual(1);
        expect(option.stopAirports).toHaveLength(option.stops);
        expect(option.flightNumbers).toHaveLength(option.stops + 1);
        expect(option.operatingAirlines).toHaveLength(option.stops + 1);
        for (const flightNumber of option.flightNumbers) {
          expect(flightNumber).toMatch(/^[A-Z]{2} \d{3,4}$/);
        }
        for (const stop of option.stopAirports) {
          expect(["EWR", "SFO"]).not.toContain(stop);
        }
        if (option.seatsLeft !== null) {
          expect(option.seatsLeft).toBeGreaterThanOrEqual(1);
          expect(option.seatsLeft).toBeLessThanOrEqual(8);
        }
      }
    }

    expect([...labelsSeen].sort()).toEqual(["Saver Award", null]);
  });

  it("invents nothing for an airline without a connector", () => {
    const search = searchNumber(1);
    expect(simulateCapturedOptions(search, "american")).toEqual([]);
    // "toString" exists on every object; it must not be mistaken for an airline.
    expect(simulateCapturedOptions(search, "toString")).toEqual([]);
  });
});

describe("persistence: edge cases", () => {
  it("starts from the seed when the saved session is damaged", async () => {
    const first = await setupSignedIn(ADMIN);
    await first.source.settings.update({ bannerText: "Old data" });

    const savedText = first.storage.read();
    if (savedText === null) throw new Error("Nothing was saved.");
    const damagedText = savedText.replace(/"session":\{[^}]*\}/, '"session":7');
    expect(damagedText).not.toBe(savedText);

    const { source } = setup(createMemoryStorage(damagedText), "b");
    expect(await source.auth.getSession()).toBeNull();
    await source.auth.signIn(ADMIN, DEMO_PASSWORD);
    expect((await source.settings.get()).bannerText).toBe("");
  });

  it("works in memory when no storage is given and there is no browser", async () => {
    // The default storage is the browser's localStorage, which Node does not have.
    const source = createMockDataSource({ now: () => START, latencyMs: 0 });
    await source.auth.signIn(ADMIN, DEMO_PASSWORD);
    await source.settings.update({ bannerText: "Kept in memory" });
    expect((await source.settings.get()).bannerText).toBe("Kept in memory");
    expect(await source.options.list()).toHaveLength(SEED_OPTION_COUNT);
  });

  it("does not answer before the latency has passed", async () => {
    const source = createMockDataSource({
      storage: createMemoryStorage(),
      now: () => START,
      latencyMs: 40,
    });
    const startedAt = Date.now();
    await source.auth.getSession();
    // Timers may fire a few milliseconds early, so the check leaves some room.
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(30);
  });

  it("follows the retention setting and drops old searches without options", async () => {
    const storage = createMemoryStorage();
    const first = setup(storage, "a");
    await first.source.auth.signIn(ADMIN, DEMO_PASSWORD);
    await first.source.settings.update({ retentionDays: 1 });
    // Nothing is cleaned up in the running instance: the cleanup happens on load.
    expect(await first.source.options.list()).toHaveLength(SEED_OPTION_COUNT);

    // A reload at the same moment: the SFO-NRT rows (2 days old) and the
    // IAD-FRA rows (26 hours old) are past one day, and so are their searches.
    const second = setup(storage, "b");
    expect(await second.source.options.list()).toHaveLength(SEED_OPTION_COUNT - 5);
    const kept = await second.source.searches.list();
    expect(kept.map((search) => formatTripRoute(search))).toEqual([
      "LAX → SYD",
      "EWR ⇄ LHR",
      "ORD → DEN",
    ]);

    // Two days later everything is too old, the search without options included.
    const twoDaysLater = new Date(START.getTime() + 2 * MINUTES_PER_DAY * MS_PER_MINUTE);
    const third = setup(storage, "c", twoDaysLater);
    expect(await third.source.options.list()).toEqual([]);
    expect(await third.source.searches.list()).toEqual([]);
    // Rules, people and the audit log are not part of the cleanup.
    expect(await third.source.team.list()).toHaveLength(5);
    expect((await third.source.audit.list()).length).toBeGreaterThanOrEqual(5);
  });
});

describe("live search (demo)", () => {
  const leg = {
    origin: "SFO",
    destination: "EWR",
    date: "2026-12-10",
    cabin: "business",
    passengers: 2,
  } as const;

  it("searches a flight with the account that searched longest ago", async () => {
    const { source } = await setupSignedIn(MEMBER);
    const united = await unitedOf(source);

    const first = await source.liveSearch.searchLeg(united.id, leg);
    const second = await source.liveSearch.searchLeg(united.id, leg);
    if (!first.ok || !second.ok) throw new Error("The demo search must find flights.");
    expect(first.options.length).toBeGreaterThan(0);
    expect(first.options.every((option) => option.origin === "SFO")).toBe(true);
    // Two accounts take turns, and the same flight always finds the same options.
    expect(second.accountId).not.toBe(first.accountId);
    expect(second.options).toEqual(first.options);
  });

  it("lets only people who manage accounts see and change them", async () => {
    const member = await setupSignedIn(MEMBER);
    await expectCode(member.source.liveSearch.getStatus(), "forbidden");
    await expectCode(member.source.liveSearch.addAccount("X"), "forbidden");

    const { source } = await setupSignedIn(ADMIN);
    await source.liveSearch.addAccount("Test account 3");
    const accountsOf = async () => {
      const status = await source.liveSearch.getStatus();
      if (!status.online) throw new Error("The demo worker is always online.");
      return status.worker.accounts;
    };
    const added = (await accountsOf()).find((account) => account.label === "Test account 3");
    if (added === undefined) throw new Error("The account was not added.");
    // A new account needs a person to sign in first; then its window stays open.
    expect(added.state).toBe("needs_sign_in");
    await source.liveSearch.openSignIn(added.id);
    const signedIn = (await accountsOf()).find((account) => account.id === added.id);
    expect(signedIn?.state).toBe("ready");
    expect(signedIn?.windowClosesAt).not.toBeNull();

    await source.liveSearch.closeWindow(added.id);
    const closed = (await accountsOf()).find((account) => account.id === added.id);
    expect(closed?.state).toBe("ready");
    expect(closed?.windowClosesAt).toBeNull();

    await source.liveSearch.removeAccount(added.id);
    expect((await accountsOf()).map((account) => account.label)).not.toContain("Test account 3");
  });

  it("refuses a search on an airline that is switched off", async () => {
    const { source } = await setupSignedIn(ADMIN);
    const united = await unitedOf(source);
    await source.airlines.setEnabled(united.id, false);
    await expectCode(source.liveSearch.searchLeg(united.id, leg), "not_found");
  });
});
