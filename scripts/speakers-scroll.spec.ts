import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";

test.describe.configure({ mode: "parallel" });
// Scrolling only: the static hero keeps software rendering from distorting the timing.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });
test.beforeEach(({}, info) => { test.skip(info.project.name !== "1440", "Desktop wheel and key behaviour"); });

const at = (page: Page) => page.evaluate(() => scrollY);
const topOf = (page: Page, id: string) => page.evaluate(name => document.getElementById(name)!.getBoundingClientRect().top + scrollY, id);
const speaker = (page: Page) => page.locator("[data-speaker-item] button").evaluateAll(all => all.findIndex(node => node.hasAttribute("aria-current")) + 1);
async function rest(page: Page) {
  let last = -1, same = 0;
  for (let i = 0; i < 60 && same < 7; i++) { await page.waitForTimeout(100); const y = await at(page); same = y === last ? same + 1 : 0; last = y; }
  return last;
}
async function place(page: Page, y: number) {
  await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), y);
  await page.waitForTimeout(650);
}
/** A trackpad swipe: a short ramp to `peak` px per event, then momentum fading to nothing. */
async function swipe(page: Page, peak: number, events: number, dir: number) {
  await page.evaluate(async ([peak, events, dir]) => {
    for (let i = 0; i < events; i++) {
      const size = i < 5 ? peak * (i + 1) / 5 : peak ** (1 - (i - 4) / (events - 5));
      document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: dir * Math.max(1, size), bubbles: true, cancelable: true }));
      await new Promise(requestAnimationFrame);
    }
  }, [peak, events, dir]);
}

test("One swipe moves one speaker at any speed, and both ends let go", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await enterExperience(page);
  const vh = page.viewportSize()!.height, first = await topOf(page, "speakers"), count = await page.locator("[data-speaker-item]").count();
  const last = first + (count - 1) * vh / 2, third = first + vh;
  for (const [peak, events] of [[12, 30], [35, 50], [90, 70], [220, 80]]) for (const dir of [1, -1]) {
    await place(page, third);
    await swipe(page, peak, events, dir);
    expect(Math.abs(await rest(page) - third - dir * vh / 2), `${peak} px, ${dir}`).toBeLessThanOrEqual(2);
    expect(await speaker(page)).toBe(3 + dir);
  }
  // Momentum from the neighbouring sections ends at the first speaker it meets.
  await place(page, await topOf(page, "countdown"));
  await swipe(page, 220, 80, -1);
  expect(Math.abs(await rest(page) - last)).toBeLessThanOrEqual(2);
  // Leaving takes one ordinary swipe.
  await swipe(page, 35, 50, 1);
  expect(await rest(page)).toBeGreaterThan(last + vh / 3);
  await place(page, first);
  await swipe(page, 35, 50, -1);
  expect(await rest(page)).toBeLessThan(first - vh / 3);
  // A page key moves one speaker as well.
  await place(page, first);
  await page.keyboard.press("PageDown");
  await expect.poll(() => at(page)).toBe(first + vh / 2);
});

test("Links land on their section, even while a speaker still snaps or on a fresh load", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/#countdown");
  await enterExperience(page);
  await rest(page);
  expect(Math.abs(await at(page) - await topOf(page, "countdown"))).toBeLessThanOrEqual(1);
  await page.reload();
  await enterExperience(page);
  await rest(page);
  expect(Math.abs(await at(page) - await topOf(page, "countdown"))).toBeLessThanOrEqual(1);
  const first = await topOf(page, "speakers");
  await place(page, first + 3 * page.viewportSize()!.height / 2);
  await swipe(page, 12, 12, -1);
  await page.waitForTimeout(200);
  await page.locator("[data-site-header]").getByRole("link", { name: "Speakers", exact: true }).evaluate((link: HTMLElement) => link.click());
  await page.waitForTimeout(1500);
  expect(Math.abs(await rest(page) - first)).toBeLessThanOrEqual(2);
  // From below, the header comes back on the way up and leaves the section full screen on arrival.
  await place(page, await topOf(page, "countdown"));
  await page.locator("[data-site-header]").getByRole("link", { name: "About", exact: true }).evaluate((link: HTMLElement) => link.click());
  await page.waitForTimeout(1500);
  expect(Math.abs(await rest(page) - await topOf(page, "about"))).toBeLessThanOrEqual(1);
  await expect(page.locator("[data-site-header]")).toHaveAttribute("data-retracted", "");
  expect(errors).toEqual([]);
});
