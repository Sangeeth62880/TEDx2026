import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_FINALE_DIR ?? "test-results/finale";
const place = (page: Page, selector: string, top: number) => page.locator(selector).evaluate((node, y) =>
  window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top - innerHeight * y), top);

test("Footer provides local time, navigation and a route back", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator("#footer nav").getByRole("link", { name: siteCopy.navigation.tickets })).toHaveAttribute("href", "/tickets");
  const clock = page.locator("#footer time");
  const initial = await clock.getAttribute("datetime");
  await expect(clock).not.toHaveAttribute("datetime", initial!);
  await expect(page.locator("#footer")).toContainText(siteCopy.licence);
  await page.getByRole("link", { name: siteCopy.backToTop }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);

  if (info.project.name === "390") {
    await page.getByRole("button", { name: siteCopy.navigation.menu }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link")).toHaveCount(6);
    await page.screenshot({ path: join(output, "390", "menu-still.jpg") });
    await menu.getByRole("link", { name: siteCopy.navigation.merch }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/merch$/);
  }

  const missing = await page.goto("/missing-finale");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: siteCopy.anomalyDetected })).toBeVisible();
  await expect(page.getByRole("link", { name: siteCopy.returnHome })).toHaveAttribute("href", "/");

});

test("Archive dust settles into the footer lattice", async ({ page }, info) => {
  await page.goto("/");
  await enterExperience(page);
  const canvas = page.locator("canvas[data-hero-ready]");
  await expect(canvas).toHaveCount(1);
  await page.mouse.move(0, 0);
  await place(page, "#footer", .97);
  await expect(canvas).not.toHaveAttribute("data-footer-field");
  for (const [name, top] of [["early", .83], ["mid", .65], ["late", .48]] as const) {
    await place(page, "#footer", top);
    await expect(canvas).toHaveAttribute("data-footer-field", "");
    await page.waitForTimeout(180);
    if (info.project.name !== "1920") await page.screenshot({ path: join(output, info.project.name, `archive-to-footer-${name}.jpg`) });
  }
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(canvas).not.toHaveAttribute("data-dust-transition");
  await expect(canvas).toHaveAttribute("data-footer-field", "");
});
