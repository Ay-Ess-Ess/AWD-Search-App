import { expect, test, type Locator, type Page } from "@playwright/test";
import { fill } from "../src/i18n";
import { ACCOUNTS, chooseDaysFromToday, openAs, t } from "./helpers";

/**
 * The main journeys through the site, run in a real browser against the
 * demo data. Each test starts with a fresh browser profile, so each one
 * starts from the same data.
 *
 * Controls are found by role and by the same words a person reads (taken
 * from the message files), never by CSS class.
 */

/** A calendar day `days` from today, as YYYY-MM-DD in local time. */
function dayFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

test.describe("opening the site", () => {
  test("there is no sign-in page: the site opens on Search as the owner", async ({ page }) => {
    await openAs(page, ACCOUNTS.owner);
    // The admin panel is not a tab of the search page.
    await expect(page.locator('a[href^="/manage"]')).toHaveCount(0);
  });

  test("/manage opens the admin panel directly", async ({ page }) => {
    await page.goto("/manage");
    await expect(
      page.getByRole("heading", { level: 1, name: t.adminDashboard.title }),
    ).toBeVisible();
    await expect(page.getByRole("navigation", { name: t.common.adminNav.label })).toBeVisible();
  });

  test("a member cannot open the admin panel", async ({ page }) => {
    await openAs(page, ACCOUNTS.member);
    await page.goto("/manage/pricing");
    await expect(page.getByText(t.common.adminAccess.title)).toBeVisible();
  });

  test("the old addresses are gone", async ({ page }) => {
    for (const address of ["/board", "/sign-in", "/admin"]) {
      const response = await page.goto(address);
      expect(response?.status()).toBe(404);
    }
  });
});

test.describe("searching", () => {
  /** The fields of one flight, found by the title above them ("Outbound", "Flight 2"). */
  function flight(page: Page, title: string): Locator {
    return page.getByRole("group", { name: title, exact: true });
  }

  /** Types a code into From or To of a flight and picks the airport from the list. */
  async function chooseAirport(page: Page, scope: Locator, label: string, code: string) {
    await scope.getByRole("combobox", { name: label }).fill(code);
    await page
      .getByRole("option", { name: new RegExp(code) })
      .first()
      .click();
  }

  /** The award search address United opens for one flight. */
  function unitedUrl(origin: string, destination: string, date: string): string {
    return `https://www.united.com/en/us/fsr/choose-flights?f=${origin}&t=${destination}&d=${date}&tt=1&at=1&sc=7&px=1&taxng=1&newHP=True&clm=7&st=bestmatches&tqp=A`;
  }

  /** The quiet link that opens United's own site in a new tab. */
  const unitedButton = (page: Page) =>
    page.getByRole("link", { name: fill(t.search.live.openSiteLabel, { airline: "United" }) });
  /** The lime button that runs the live search (demo results in the test build). */
  const liveButton = (page: Page) =>
    page.getByRole("button", { name: fill(t.search.live.searchLabel, { airline: "United" }) });
  const results = (page: Page) => page.getByRole("region", { name: t.search.results.heading });
  const tripSteps = (page: Page) =>
    page.getByRole("region", { name: fill(t.search.trip.heading, { airline: "United" }) });
  const recentSearches = (page: Page) =>
    page.getByRole("region", { name: t.search.recent.heading });

  test.beforeEach(async ({ context }) => {
    // A test must never contact the real airline.
    await context.route("https://www.united.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>stub</title>" }),
    );
  });

  test("a one-way trip opens its award search with the trip filled in", async ({
    page,
    context,
  }) => {
    await openAs(page, ACCOUNTS.member);
    await page.getByRole("radio", { name: t.common.tripTypes.one_way }).click();

    const only = flight(page, t.search.form.legTitles.single);
    await chooseAirport(page, only, t.search.form.from, "EWR");
    await chooseAirport(page, only, t.search.form.to, "LHR");
    await chooseDaysFromToday(page, 30, only);

    await expect(unitedButton(page)).toHaveAttribute(
      "href",
      unitedUrl("EWR", "LHR", dayFromToday(30)),
    );
    const newTab = context.waitForEvent("page");
    await unitedButton(page).click();
    await (await newTab).close();

    // One flight needs no trip steps. The search is remembered under "Recent searches".
    await expect(tripSteps(page)).toHaveCount(0);
    await expect(recentSearches(page).getByText("EWR → LHR").first()).toBeVisible();
  });

  test("a round trip opens the outbound flight, then the return flight from its card", async ({
    page,
    context,
  }) => {
    await openAs(page, ACCOUNTS.member);
    // Round trip is the default, as in the design.
    await expect(page.getByRole("radio", { name: t.common.tripTypes.round_trip })).toBeChecked();

    const outbound = flight(page, t.search.form.legTitles.outbound);
    await chooseAirport(page, outbound, t.search.form.from, "EWR");
    await chooseAirport(page, outbound, t.search.form.to, "LHR");
    await chooseDaysFromToday(page, 30, outbound);

    // The return flight follows the outbound airports and starts a week later.
    const back = flight(page, t.search.form.legTitles.return);
    for (const field of [t.search.form.from, t.search.form.to]) {
      await expect(back.getByRole("combobox", { name: field })).toHaveCount(0);
    }
    await expect(back).toContainText(
      fill(t.search.form.sameAsOutbound, { field: t.search.form.from }),
    );
    await expect(back).toContainText("(LHR)");

    await expect(unitedButton(page)).toHaveAttribute(
      "href",
      unitedUrl("EWR", "LHR", dayFromToday(30)),
    );
    const outboundTab = context.waitForEvent("page");
    await unitedButton(page).click();
    await (await outboundTab).close();

    const returnCard = (label: string) =>
      tripSteps(page).getByRole("link", {
        name: fill(label, {
          leg: t.search.form.legTitles.return,
          route: "LHR → EWR",
          airline: "United",
        }),
      });
    await expect(returnCard(t.search.trip.openLabel)).toHaveAttribute(
      "href",
      unitedUrl("LHR", "EWR", dayFromToday(37)),
    );
    const returnTab = context.waitForEvent("page");
    await returnCard(t.search.trip.openLabel).click();
    await (await returnTab).close();
    await expect(returnCard(t.search.trip.openedLabel)).toBeVisible();

    // The whole trip is remembered as one search, next to Sam's two earlier ones.
    await expect(recentSearches(page).getByRole("listitem")).toHaveCount(3);
    await expect(recentSearches(page).getByText("EWR ⇄ LHR")).toHaveCount(2);
  });

  test("a multi-city trip adds and removes flights", async ({ page, context }) => {
    await openAs(page, ACCOUNTS.member);
    await page.getByRole("radio", { name: t.common.tripTypes.multi_city }).click();
    const removeButtons = page.getByRole("button", {
      name: new RegExp(`^${t.search.form.removeLeg}`),
    });
    // A multi-city trip has two flights at least, so neither can be removed.
    await expect(removeButtons).toHaveCount(0);

    const first = flight(page, fill(t.search.form.legTitles.numbered, { number: 1 }));
    await chooseAirport(page, first, t.search.form.from, "EWR");
    await chooseAirport(page, first, t.search.form.to, "LHR");
    await chooseDaysFromToday(page, 30, first);

    const second = flight(page, fill(t.search.form.legTitles.numbered, { number: 2 }));
    await chooseAirport(page, second, t.search.form.from, "LHR");
    await chooseAirport(page, second, t.search.form.to, "CDG");
    // The calendar of a later flight opens on the day of the flight before it.
    await chooseDaysFromToday(page, 3, second);

    // A new flight leaves from where the last one lands and flies back home.
    await page.getByRole("button", { name: t.search.form.addLeg }).click();
    const third = flight(page, fill(t.search.form.legTitles.numbered, { number: 3 }));
    await expect(third.getByRole("combobox", { name: t.search.form.from })).toHaveValue(/CDG/);
    await expect(third.getByRole("combobox", { name: t.search.form.to })).toHaveValue(/EWR/);
    await expect(removeButtons).toHaveCount(3);

    // Without flight 2 the trip is EWR → LHR, then CDG → EWR.
    await page
      .getByRole("button", {
        name: fill(t.search.form.removeLegLabel, {
          leg: fill(t.search.form.legTitles.numbered, { number: 2 }),
        }),
      })
      .click();
    await expect(removeButtons).toHaveCount(0);

    const newTab = context.waitForEvent("page");
    await unitedButton(page).click();
    await (await newTab).close();
    await expect(tripSteps(page).getByRole("link")).toHaveCount(2);
    await expect(
      tripSteps(page).getByRole("link", {
        name: fill(t.search.trip.openLabel, {
          leg: fill(t.search.form.legTitles.numbered, { number: 2 }),
          route: "CDG → EWR",
          airline: "United",
        }),
      }),
    ).toHaveAttribute("href", unitedUrl("CDG", "EWR", dayFromToday(37)));
    await expect(recentSearches(page).getByText("EWR → LHR / CDG → EWR")).toBeVisible();
  });

  test("an incomplete trip shows what is missing instead of searching", async ({
    page,
    context,
  }) => {
    await openAs(page, ACCOUNTS.member);
    let opened = false;
    context.on("page", () => {
      opened = true;
    });

    await liveButton(page).click();
    await expect(page.getByText(t.common.validation.airport).first()).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await unitedButton(page).click();
    expect(opened).toBe(false);
  });

  test("a live search shows each flight with miles, taxes and our cash price", async ({ page }) => {
    await openAs(page, ACCOUNTS.member);
    const outbound = flight(page, t.search.form.legTitles.outbound);
    await chooseAirport(page, outbound, t.search.form.from, "EWR");
    await chooseAirport(page, outbound, t.search.form.to, "LHR");
    await chooseDaysFromToday(page, 30, outbound);
    await liveButton(page).click();

    // Both flights of the round trip are searched, one after the other.
    const found = results(page);
    await expect(found.getByText("EWR ⇄ LHR")).toBeVisible();
    const returnStep = found.getByRole("button", { name: /LHR → EWR/ });
    await expect(returnStep).toContainText(/\d+ flights?/, { timeout: 15_000 });

    // Every flight shows its miles and a cash price in dollars.
    const firstCard = found.getByRole("article").first();
    await expect(firstCard).toContainText(t.search.results.miles);
    await expect(firstCard).toContainText(/\$[\d,]+\.\d\d/);
    await expect(found.getByText(/\d+ of \d+ flights/)).toBeVisible();

    // The "Nonstop" stops chip can leave fewer flights; "All" cabins brings them back.
    await found.getByRole("radio", { name: t.search.results.nonstop, exact: true }).click();
    await found.getByRole("radio", { name: new RegExp(`^${t.search.results.allCabins}`) }).click();

    // The return flight has its own results.
    await returnStep.click();
    await expect(found.getByText(/LHR to EWR/)).toBeVisible();
    await expect(found.getByRole("article").first()).toBeVisible();

    // The trip is remembered under "Recent searches" like any other search.
    await expect(recentSearches(page).getByText("EWR ⇄ LHR")).toHaveCount(2);
  });

  test("recent searches show only the person's own searches", async ({ page }) => {
    await openAs(page, ACCOUNTS.member);
    const recent = recentSearches(page);
    // Sam searched London (a round trip) and Tokyo; Sydney belongs to Mira and Frankfurt to the owner.
    await expect(recent.getByText("EWR ⇄ LHR")).toBeVisible();
    await expect(recent.getByText(t.common.tripTypes.round_trip)).toBeVisible();
    await expect(recent.getByRole("listitem")).toHaveCount(2);
    await expect(recent.getByText(/SYD|FRA/)).toHaveCount(0);
  });
});

test.describe("admin", () => {
  test("search history lists the whole team and filters by person", async ({ page }) => {
    await page.goto("/manage/searches");
    const history = page.getByRole("list", { name: t.adminSearches.title });
    // Five searches by three people in the seed data.
    await expect(history.getByRole("listitem")).toHaveCount(5);

    await page.getByRole("radio", { name: /Sam Rivera/ }).click();
    await expect(
      page.getByText(fill(t.adminSearches.count.other, { shown: 2, count: 5 })),
    ).toBeVisible();
    const rows = history.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    for (const row of await rows.all()) await expect(row).toContainText("Sam Rivera");
  });

  test("changing the promotional rate saves a new rate", async ({ page }) => {
    await openAs(page, ACCOUNTS.admin);
    await page.goto("/manage/pricing");

    const saverRules = page.getByRole("button", {
      name: /Edit rule: United · Label contains Saver/,
    });
    await saverRules.first().click();
    await page.getByLabel(t.adminPricing.editor.rate).fill("0.019");
    await page.getByRole("button", { name: t.adminPricing.editor.save }).click();
    await expect(page.getByText(t.adminPricing.editor.saved)).toBeVisible();
    // The new version is listed beside the one it replaces until it starts.
    await expect(saverRules.filter({ hasText: "0.019" })).toBeVisible();
  });

  test("a rate change above 20% asks for a second confirmation", async ({ page }) => {
    await openAs(page, ACCOUNTS.admin);
    await page.goto("/manage/pricing");

    await page
      .getByRole("button", { name: /Edit rule: United · Label contains Saver/ })
      .first()
      .click();
    await page.getByLabel(t.adminPricing.editor.rate).fill("0.03");
    await page.getByRole("button", { name: t.adminPricing.editor.save }).click();

    const confirm = page.getByRole("alertdialog", {
      name: t.adminPricing.confirmLargeChange.title,
    });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: t.adminPricing.confirmLargeChange.confirm }).click();
    await expect(page.getByText(t.adminPricing.editor.saved)).toBeVisible();
  });

  test("switching United off removes its search button", async ({ page }) => {
    await page.goto("/manage/airlines");

    await page
      .getByRole("switch", { name: fill(t.adminAirlines.switchLabel, { airline: "United" }) })
      .click();
    await page.getByRole("button", { name: t.adminAirlines.confirmOff.confirm }).click();
    await expect(
      page.getByText(fill(t.adminAirlines.switchedOff, { airline: "United" })),
    ).toBeVisible();

    await page.goto("/");
    await expect(page.getByText(t.search.airlines.noneTitle)).toBeVisible();
    await expect(
      page.getByRole("button", { name: fill(t.search.live.searchLabel, { airline: "United" }) }),
    ).toHaveCount(0);

    // Look inside the table: the "Action" filter above it lists the same words.
    await page.goto("/manage/audit");
    const auditLog = page.getByRole("list", { name: t.adminAudit.title });
    await expect(
      auditLog.getByText(t.common.auditActions["airline.disabled"]).first(),
    ).toBeVisible();
  });

  test("United accounts: an admin adds an account with its sign-in and it signs in", async ({
    page,
  }) => {
    await openAs(page, ACCOUNTS.admin);
    await page.goto("/manage/accounts");
    const list = page.getByRole("list", { name: t.adminAccounts.list });
    await expect(list.getByText("Demo account 1")).toBeVisible();

    // The "Add an account" pop-up asks for the name and the United sign-in.
    await page.getByRole("button", { name: t.adminAccounts.form.add }).click();
    const dialog = page.getByRole("dialog", { name: t.adminAccounts.addDialog.title });
    await dialog.getByLabel(t.adminAccounts.addDialog.nameLabel).fill("Test account 3");
    await dialog.getByLabel(t.adminAccounts.addDialog.emailLabel).fill("three@example.com");
    await dialog.getByLabel(t.adminAccounts.addDialog.passwordLabel).fill("secret-pw");
    await dialog.getByRole("button", { name: t.adminAccounts.addDialog.submit }).click();

    // The demo signs in at once, so the pop-up turns green.
    await expect(
      dialog.getByText(fill(t.adminAccounts.addDialog.ready, { label: "Test account 3" })),
    ).toBeVisible();
    await dialog.getByRole("button", { name: t.adminAccounts.addDialog.done }).click();

    const row = list.getByRole("listitem").filter({ hasText: "Test account 3" });
    await expect(row).toContainText(t.adminAccounts.states.ready);
  });
});
