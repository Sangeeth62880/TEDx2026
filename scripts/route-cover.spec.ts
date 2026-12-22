import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";

/** The dust covers the whole screen while this is set, so it must never last. */
const uncovered = (page: Page, timeout: number) =>
  expect(page.locator("html")).not.toHaveAttribute("data-route-changing", { timeout });
const click = (page: Page, href: string) =>
  page.evaluate(target => document.querySelector<HTMLElement>(`[data-site-header] a[href="${target}"]`)!.click(), href);

/** Presses Back and Forward as fast as the browser moves between entries, well inside the 150 ms cover. */
const press = (page: Page, steps: number[]) => page.evaluate(async moves => {
  for (const move of moves) {
    const from = location.pathname;
    history.go(move);
    while (location.pathname === from) await new Promise(resolve => { setTimeout(resolve, 2); });
  }
}, steps);

async function openTeam(page: Page) {
  await page.goto("/");
  await enterExperience(page);
  await click(page, "/team");
  await expect(page.locator("#team")).toBeVisible();
  // Reduced motion used to hold the old page for 4 s here, waiting for frames the browser does not draw.
  await uncovered(page, 3000);
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`Back and Forward pressed under the cover never leave a black screen (${reducedMotion})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion });
    await openTeam(page);

    // Team > Back > Forward ends on the page that never left.
    await press(page, [-1, 1]);
    await uncovered(page, 3000);
    await expect(page).toHaveURL(/\/team$/);
    await expect(page.locator("#team")).toBeVisible();

    // One more Back ends on home, whole and scrollable.
    await press(page, [-1, 1, -1]);
    await uncovered(page, 3000);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("#hero")).toBeVisible();
    await expect(page.locator("#team")).toHaveCount(0);
    await expect(page.locator("canvas[data-hero-canvas]")).toHaveAttribute("data-hero-ready", "true", { timeout: 10_000 });
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");

    // History is intact: Forward still opens Team.
    await page.evaluate(() => history.forward());
    await expect(page.locator("#team")).toBeVisible();
    await uncovered(page, 3000);
    expect(errors).toEqual([]);
  });
}

test("Back pressed while a click's cover closes goes back, and the page matches the address", async ({ page }) => {
  await page.goto("/merch");
  await click(page, "/team");
  await expect(page.locator("#team")).toBeVisible();
  await uncovered(page, 6000);
  await click(page, "/tickets");
  await press(page, [-1]);
  await uncovered(page, 3000);
  await expect(page).toHaveURL(/\/merch$/);
  await expect(page.locator("#merch")).toBeVisible();
  await expect(page.locator("#team")).toHaveCount(0);
});

test("a photo that is slow to load does not hold the cover closed", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/team\/.*-tile-/, async route => { await held; await route.continue().catch(() => {}); });
  await page.goto("/");
  await enterExperience(page);
  await click(page, "/team");
  await expect(page.locator("#team")).toBeVisible();
  await uncovered(page, 3000);
  await expect(page.locator("#team h1")).toBeVisible();
  // The photos then arrive on the open page.
  release();
  await expect(page.locator("[data-team-group]").first().locator('[data-photo="ready"]').first()).toBeVisible();
});
