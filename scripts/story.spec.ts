import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { content, siteCopy, TODO } from "../src/content/content";
import { countdown, eventInterlude } from "../src/lib/eventInterlude";
import { enterExperience } from "./intro";

test("the venue beat requires a valid date and venue and counts by local day", async ({ page }, info) => {
  // Exercise the complete-data path with an archived event from content.ts.
  const edition = content.editions.find(item => item.year === 2026)!;
  const archived = { ...edition, calendarDate: "2026-01-31" };
  const schedule = eventInterlude(archived)!;
  expect(schedule.numerals).toBe("31 / 01");
  expect(schedule.start).toBe(Date.parse("2026-01-30T18:30:00Z"));
  expect(countdown(schedule.start - 1001, schedule.start, schedule.end)).toBe("T-000:00:00:02");
  expect(countdown(schedule.start, schedule.start, schedule.end)).toBe(siteCopy.interludeLive);
  expect(countdown(schedule.end, schedule.start, schedule.end)).toBe(siteCopy.interludeArchived);
  expect(eventInterlude({ ...archived, date: TODO })).toBeUndefined();
  expect(eventInterlude({ ...archived, venue: TODO })).toBeUndefined();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?perf");
  await expect(page.locator("html[data-loading]")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator("#venue")).toHaveCount(0);
  await expect(page.locator("#team + #tickets")).toHaveAttribute("data-hud-index", "06");
  await expect(page.locator("#footer")).toHaveAttribute("data-hud-index", "07");
  await page.locator("#tickets").scrollIntoViewIfNeeded();
  await expect(page.locator("#tickets")).toContainText(content.event.date);
  const out = `test-results/story/${info.project.name}`;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: `${out}/tickets-no-venue.png` });
});

test("the archive cover returns to its frame and sheet photographs resolve through dust", async ({ page }, info) => {
  const out = `test-results/story/${info.project.name}`;
  await mkdir(out, { recursive: true });
  await page.goto("/?perf");
  await enterExperience(page);
  const frame = page.locator('[data-frame="2024"] button');
  await page.keyboard.press("Tab");
  await frame.focus();
  await frame.press("Enter");
  const sheet = page.getByRole("dialog");
  const surface = sheet.locator(":scope > div");
  await expect(sheet).toBeVisible();
  await expect(surface).not.toHaveCSS("clip-path", "none");
  await page.waitForTimeout(140);
  await page.screenshot({ path: `${out}/sheet-opening.png` });
  await expect(surface).toHaveAttribute("data-sheet-ready");
  const photos = sheet.locator("[data-archive-photo] [data-dust-image]");
  expect(await photos.count()).toBeGreaterThan(2);
  const last = photos.last();
  await expect(last).toHaveAttribute("data-image-visible", "false");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-image-visible", "true");
  await page.screenshot({ path: `${out}/sheet-resolved.png` });
  await writeFile(`${out}/perf-sheet.txt`, await page.locator("[data-perf-overlay]").innerText());

  const transitions = await page.locator("img").evaluateAll(images =>
    images.map(image => getComputedStyle(image).transitionDuration).filter(duration => duration !== "0s"));
  expect(transitions).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(surface).not.toHaveCSS("clip-path", "none");
  await page.waitForTimeout(170);
  await page.screenshot({ path: `${out}/sheet-closing.png` });
  await expect(sheet).toHaveCount(0);
  await expect(frame).toBeFocused();
});
