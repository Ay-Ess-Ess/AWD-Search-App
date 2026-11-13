import { expect, type Page } from "@playwright/test";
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

/**
 * Opens the Search page as the given demo account. There is no sign-in page
 * for now: the site starts as the owner, and the "Demo data" menu switches
 * to another person.
 */
export async function openAs(page: Page, account: Account): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: t.search.title })).toBeVisible();
  const accountButton = page.getByRole("button", { name: t.common.account.menu });

  if (account.email !== ACCOUNTS.owner.email) {
    await page.getByRole("button", { name: t.common.demo.badge }).click();
    await page.getByLabel(t.common.demo.role).selectOption(account.email);
    await page.keyboard.press("Escape");
  }
  // The account button shows the person's name once the session is theirs.
  await expect(accountButton).toContainText(account.name);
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
