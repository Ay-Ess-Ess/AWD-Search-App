import { expect, type Locator, type Page } from "@playwright/test";
import { en } from "../src/i18n/messages/en";

/** The demo accounts that exist in the seed data. */
export const ACCOUNTS = {
  owner: { email: "owner@milepost.test", name: "Alex Morgan" },
  admin: { email: "admin@milepost.test", name: "Dana Petrescu" },
  member: { email: "sam@milepost.test", name: "Sam Rivera" },
} as const;

export type Account = (typeof ACCOUNTS)[keyof typeof ACCOUNTS];

/** The text of the site, so tests find controls by the same words a person reads. */
export const t = en;

/** The headline of the Search page, its only <h1>. */
export const SEARCH_HEADLINE = `${t.search.hero.before} ${t.search.hero.highlight}`;

/**
 * Opens the Search page as the given demo account. There is no sign-in page
 * for now: the site starts as the owner, and the "Demo data" menu switches
 * to another person.
 */
export async function openAs(page: Page, account: Account): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: SEARCH_HEADLINE })).toBeVisible();
  // The demo pill in the top bar names the person the site is showing.
  const demoButton = page.getByRole("button", { name: new RegExp(`^${t.common.demo.badge}`) });

  if (account.email !== ACCOUNTS.owner.email) {
    await demoButton.click();
    await page.getByLabel(t.common.demo.role).click();
    await page.getByRole("option", { name: account.name }).click();
    await page.keyboard.press("Escape");
  }
  await expect(demoButton).toContainText(account.name);
}

/**
 * Chooses a day in a date picker of the search form with the keyboard, the
 * way a person would: the calendar opens on today (or on the first day that
 * can be chosen, for a later flight), and every Arrow Down is one week,
 * every Arrow Right one day. `scope` is the flight whose date to choose.
 */
export async function chooseDaysFromToday(
  page: Page,
  days: number,
  scope: Page | Locator = page,
): Promise<void> {
  await scope.getByRole("button", { name: new RegExp(`^${t.search.form.date}`) }).click();
  // The calendar puts the focus on today once it is open; keys pressed before that are lost.
  await expect(page.locator("[data-day]:focus")).toHaveCount(1);
  for (let week = 0; week < Math.floor(days / 7); week += 1) await page.keyboard.press("ArrowDown");
  for (let day = 0; day < days % 7; day += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
}

/**
 * Starts every test from the same demo data. The demo data lives in the
 * browser's localStorage, and each Playwright test gets a fresh browser
 * profile, so there is nothing to clean up; this exists for tests that
 * change data and then reload.
 */
export async function resetDemoData(page: Page): Promise<void> {
  await page.evaluate(() => window.localStorage.removeItem("milepost.demo.v1"));
}
