import { expect, test } from "@playwright/test";
import { ACCOUNTS, openAs } from "./helpers";

/**
 * Takes a picture of every page in both themes and at two widths, for a
 * visual check. It only runs on request:
 *
 *   SCREENSHOTS=1 npm run e2e -- screenshots
 *
 * The pictures land in test-results/screens/.
 */
const ROUTES = [
  "/",
  "/manage",
  "/manage/searches",
  "/manage/airlines",
  "/manage/pricing",
  "/manage/team",
  "/manage/extension",
  "/manage/audit",
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

test.describe("screenshot tour", () => {
  test.skip(process.env.SCREENSHOTS !== "1", "Set SCREENSHOTS=1 to take the pictures.");

  for (const scheme of ["light", "dark"] as const) {
    for (const viewport of VIEWPORTS) {
      test(`${scheme} theme, ${viewport.name}`, async ({ page }) => {
        test.setTimeout(180_000);
        const folder = `test-results/screens/${scheme}-${viewport.name}`;
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ colorScheme: scheme });

        await openAs(page, ACCOUNTS.owner);
        for (const route of ROUTES) {
          await page.goto(route);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          // Let the demo data (about 120 ms per request) arrive and the layout settle.
          await page.waitForTimeout(900);
          const name = route === "/" ? "search" : route.replace(/^\//, "").replaceAll("/", "-");
          await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true });
        }
      });
    }
  }
});
