import { expect, type Page } from "@playwright/test";
import { siteCopy } from "../src/content/content";

export async function enterExperience(page: Page) {
  await page.getByRole("button", { name: siteCopy.skip }).click();
  await expect(page.locator(".calibration")).toHaveCount(0);
}
