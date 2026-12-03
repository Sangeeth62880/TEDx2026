import { expect, type Page } from "@playwright/test";
import { siteCopy } from "../src/content/content";

export async function enterExperience(page: Page) {
  const touchFirst = await page.evaluate(() =>
    matchMedia("(hover: none) and (pointer: coarse) and (prefers-reduced-motion: no-preference)").matches);
  if (touchFirst) {
    await expect(page.locator(".calibration")).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" })));
  } else {
    await page.getByRole("button", { name: siteCopy.skip }).click();
  }
  await expect(page.locator(".calibration")).toHaveCount(0);
}
