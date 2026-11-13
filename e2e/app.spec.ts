import { expect, test } from "@playwright/test";
import { fill } from "../src/i18n";
import { ACCOUNTS, openAs, t } from "./helpers";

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
  test("the airline button opens its award search with the trip filled in", async ({
    page,
    context,
  }) => {
    // A test must never contact the real airline.
    await context.route("https://www.united.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>stub</title>" }),
    );
    await openAs(page, ACCOUNTS.member);

    await page.getByRole("combobox", { name: t.search.form.from }).fill("EWR");
    await page.getByRole("option", { name: /EWR/ }).first().click();
    await page.getByRole("combobox", { name: t.search.form.to }).fill("LHR");
    await page.getByRole("option", { name: /LHR/ }).first().click();
    const date = dayFromToday(30);
    await page.getByLabel(t.search.form.date).fill(date);

    const united = page.getByRole("link", {
      name: fill(t.search.airlines.openOn, { airline: "United" }),
    });
    await expect(united).toHaveAttribute(
      "href",
      `https://www.united.com/en/us/fsr/choose-flights?f=EWR&t=LHR&d=${date}&tt=1&at=1&sc=7&px=1&taxng=1&newHP=True&clm=7&st=bestmatches&tqp=A`,
    );

    const newTab = context.waitForEvent("page");
    await united.click();
    await (await newTab).close();

    // The search is remembered under "Your recent searches".
    const recent = page.getByRole("region", { name: t.search.recent.heading });
    await expect(recent.getByText("EWR → LHR").first()).toBeVisible();
  });

  test("an incomplete trip shows what is missing instead of opening the airline", async ({
    page,
    context,
  }) => {
    await openAs(page, ACCOUNTS.member);
    let opened = false;
    context.on("page", () => {
      opened = true;
    });

    await page
      .getByRole("link", { name: fill(t.search.airlines.openOn, { airline: "United" }) })
      .click();
    await expect(page.getByText(t.common.validation.airport).first()).toBeVisible();
    expect(opened).toBe(false);
  });

  test("recent searches show only the person's own searches", async ({ page }) => {
    await openAs(page, ACCOUNTS.member);
    const recent = page.getByRole("region", { name: t.search.recent.heading });
    // Sam searched London and Tokyo; Sydney belongs to Mira and Frankfurt to the owner.
    await expect(recent.getByText("EWR → LHR")).toBeVisible();
    await expect(recent.getByRole("listitem")).toHaveCount(2);
    await expect(recent.getByText(/SYD|FRA/)).toHaveCount(0);
  });
});

test.describe("admin", () => {
  test("search history lists the whole team and filters by person", async ({ page }) => {
    await page.goto("/manage/searches");
    const history = page.getByRole("table", { name: t.adminSearches.title });
    // Five searches by three people in the seed data, plus the header row.
    await expect(history.getByRole("row")).toHaveCount(6);

    await page.getByLabel(t.adminSearches.filters.person).selectOption({ label: "Sam Rivera (2)" });
    await expect(page.getByText(fill(t.adminSearches.count.other, { count: 2 }))).toBeVisible();
    const rows = history.getByRole("row");
    await expect(rows).toHaveCount(3);
    for (const row of await rows.all()) {
      if ((await row.getByRole("cell").count()) > 0) await expect(row).toContainText("Sam Rivera");
    }
  });

  test("changing the promotional rate saves a new rate", async ({ page }) => {
    await openAs(page, ACCOUNTS.admin);
    await page.goto("/manage/pricing");

    const rules = page.getByRole("table", { name: t.adminPricing.rules.heading });
    const saverRule = rules.getByRole("row").filter({ hasText: "Saver" });
    await saverRule.getByRole("button", { name: t.adminPricing.rules.edit }).click();
    await page.getByLabel(t.adminPricing.editor.rate).fill("0.019");
    await page.getByRole("button", { name: t.adminPricing.editor.save }).click();
    await expect(page.getByText(t.adminPricing.editor.saved)).toBeVisible();
    // The new version is listed beside the one it replaces until it starts.
    await expect(saverRule.filter({ hasText: "0.019" })).toBeVisible();
  });

  test("a rate change above 20% asks for a second confirmation", async ({ page }) => {
    await openAs(page, ACCOUNTS.admin);
    await page.goto("/manage/pricing");

    const rules = page.getByRole("table", { name: t.adminPricing.rules.heading });
    await rules
      .getByRole("row")
      .filter({ hasText: "Saver" })
      .getByRole("button", { name: t.adminPricing.rules.edit })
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
      page.getByRole("link", { name: fill(t.search.airlines.openOn, { airline: "United" }) }),
    ).toHaveCount(0);

    // Look inside the table: the "Action" filter above it lists the same words.
    await page.goto("/manage/audit");
    const auditLog = page.getByRole("table", { name: t.adminAudit.title });
    await expect(
      auditLog.getByText(t.common.auditActions["airline.disabled"]).first(),
    ).toBeVisible();
  });
});
