import { expect, test } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { content, siteCopy } from "../src/content/content";

const output = process.env.TEDX_SPEAKERS_DIR ?? "test-results/speakers";
const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";
const genesis = content.editions.find(edition => edition.name === "Genesis")!;

test("the current announcement links to readable Genesis speaker cards", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const section = page.locator("#speakers");
  const archive = page.locator("#past-speakers");
  await expect(section.getByRole("heading", { name: siteCopy.navigation.speakers })).toBeVisible();
  await expect(section.getByText(siteCopy.lineupStatus)).toBeVisible();
  await expect(section.getByRole("button")).toHaveCount(0);
  await expect(section.getByText("MOCK SPEAKER", { exact: false })).toHaveCount(0);
  await expect(page.locator("#speakers + #past-speakers + #footer")).toHaveCount(1);
  await expect(page.locator("main #tickets, main #venue, #footer [data-footer-ticket-status]")).toHaveCount(0);

  const link = section.getByRole("link", { name: siteCopy.browsePastSpeakers });
  await section.evaluate(node => node.scrollIntoView({ block: "start" }));
  await expect(link).toBeInViewport();
  await page.screenshot({ path: join(output, info.project.name, "lineup.jpg") });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#past-speakers$/);
  await expect(archive).toBeFocused();
  await expect(archive.getByText(genesis.date)).toBeVisible();
  const cards = archive.getByRole("listitem");
  await expect(cards).toHaveCount(genesis.speakers.length);
  for (const [i, speaker] of genesis.speakers.entries()) {
    const card = cards.nth(i);
    await expect(card.getByRole("heading", { name: speaker.name })).toBeVisible();
    await expect(card.getByText(speaker.bio)).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await card.locator("img").evaluate((image: HTMLImageElement) => image.decode());
  }
  await archive.evaluate(node => node.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: join(output, info.project.name, "archive.jpg") });
  await expect(archive.locator("canvas")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("production bundles exclude the mock roster", async ({}, info) => {
  test.skip(!production || info.project.name !== "1440", "Check the production artifacts once.");
  for (const directory of [".next/server", ".next/static"]) {
    const entries = await readdir(directory, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(js|map)$/.test(entry.name)) continue;
      const file = join(entry.parentPath, entry.name);
      expect(await readFile(file, "utf8"), file).not.toMatch(/MOCK SPEAKER|MOCK ORGANISATION|MOCK biography/);
    }
  }
});
