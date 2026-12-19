import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_FINALE_DIR ?? "test-results/finale";

test("Footer provides navigation and a route back", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator("#footer").getByRole("link", { name: siteCopy.navigation.tickets })).toHaveAttribute("href", "/tickets");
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
