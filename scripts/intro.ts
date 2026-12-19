import { expect, type Page } from "@playwright/test";

/** The loader has no skip: wait for it to play through. */
export async function enterExperience(page: Page) {
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 30_000 });
}
