import { enterExperience } from "./intro";
import { expect, test, type Page } from "@playwright/test";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_SPEAKERS_DIR ?? "test-results/speakers";
const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";

async function skipIntro(page: Page) {
  await enterExperience(page);
  await expect(page.locator(".calibration")).toHaveCount(0);
}

test("T3 and live redacted subjects", async ({ page }, info) => {
  const dir = join(output, "live", info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await skipIntro(page);
  await page.mouse.move(2, 2);
  const speakers = page.locator("#speakers");
  await expect(speakers.getByRole("listitem")).toHaveCount(6);
  await expect(speakers.getByText(siteCopy.lineupStatus)).toBeVisible();
  await expect(page.getByText("MOCK SPEAKER", { exact: false })).toHaveCount(0);
  const transition = async (ratio: number) => speakers.evaluate((node, fraction) => {
    window.scrollTo(0, scrollY + node.getBoundingClientRect().top - innerHeight * fraction);
  }, ratio);
  // Arrive through the last cards. Their photographs reveal on first sight and share the effect slot.
  for (const frame of (await page.locator("#journey [data-frame]").all()).slice(-2)) {
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
  }
  for (const [stage, ratio] of [["entry", .92], ["collapse", .61], ["slices", .51], ["wipe", .31]] as const) {
    await transition(ratio);
    await page.waitForTimeout(130);
    if (stage === "slices") {
      const frame = page.locator("#journey [data-frame]").last();
      if (info.project.name !== "390") await expect(frame).toHaveCSS("clip-path", /^polygon/);
      const wipe = Number(await speakers.evaluate(node => node.style.getPropertyValue("--wipe")));
      expect(wipe).toBeGreaterThan(0);
      expect(wipe).toBeLessThan(1);
    }
    await page.screenshot({ path: join(dir, `t3-${stage}.jpg`) });
  }
  await transition(0);
  await expect.poll(() => speakers.evaluate(node => node.style.getPropertyValue("--wipe"))).toBe("1");
  await page.screenshot({ path: join(dir, "redacted.jpg") });
  if (info.project.name === "390") return;
  const block = speakers.locator('span[aria-hidden="true"]').first();
  const locked = await block.textContent();
  expect(locked).toBe("█".repeat(12));
  await block.hover();
  await expect(block).toHaveAttribute("data-scrambling", "");
  expect(await block.textContent()).not.toBe(locked);
  await page.screenshot({ path: join(dir, "scrambling.jpg") });
  await expect(block).toHaveText(locked!);
  await page.screenshot({ path: join(dir, "settled.jpg") });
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
