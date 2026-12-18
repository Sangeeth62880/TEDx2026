import { enterExperience } from "./intro";
import { expect, test, type Page } from "@playwright/test";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { content } from "../src/content/content";

const output = process.env.TEDX_SPEAKERS_DIR ?? "test-results/speakers";
const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";

async function skipIntro(page: Page) {
  await enterExperience(page);
  await expect(page.locator(".calibration")).toHaveCount(0);
}

test("T3 and Voices of 25 subjects carousel", async ({ page }, info) => {
  const dir = join(output, "live", info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await skipIntro(page);
  await page.mouse.move(2, 2);

  const speakers = page.locator("#speakers");
  const expectedSpeakers = content.pendingArchive.speakers.entries;
  await expect(speakers.getByRole("listitem")).toHaveCount(expectedSpeakers.length);
  await expect(speakers.getByRole("heading", { name: /Voices of ’26/i })).toBeVisible();
  await expect(speakers.getByText("SPEAKERS.2025")).toBeVisible();
  await expect(page.getByText("MOCK SPEAKER", { exact: false })).toHaveCount(0);

  const transition = async (ratio: number) => speakers.evaluate((node, fraction) => {
    window.scrollTo(0, scrollY + node.getBoundingClientRect().top - innerHeight * fraction);
  }, ratio);
  for (const [stage, ratio] of [["entry", .92], ["collapse", .61], ["slices", .51], ["wipe", .31]] as const) {
    await transition(ratio);
    await page.waitForTimeout(130);
    if (stage === "slices") {
      const frame = page.locator('#journey [data-frame="TBA"]');
      if (info.project.name !== "390") await expect(frame).toHaveCSS("clip-path", /^polygon/);
      const wipe = Number(await speakers.evaluate(node => node.style.getPropertyValue("--wipe")));
      expect(wipe).toBeGreaterThan(0);
      expect(wipe).toBeLessThan(1);
    }
    await page.screenshot({ path: join(dir, `t3-${stage}.jpg`) });
  }

  await transition(0);
  await expect.poll(() => speakers.evaluate(node => node.style.getPropertyValue("--wipe"))).toBe("1");
  await speakers.getByRole("button", { name: "Go to speaker 1" }).click();
  await page.waitForTimeout(1300);
  await page.screenshot({ path: join(dir, "voices-default.jpg") });

  const firstCard = speakers.locator("li[data-active='true'] button");
  await expect(firstCard).toHaveAttribute("aria-pressed", "false");
  await firstCard.click();
  await expect(firstCard).toHaveAttribute("aria-pressed", "true");
  await expect(firstCard).toContainText("About");
  await expect(firstCard).toContainText(expectedSpeakers[0].bio);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(dir, "voices-flipped.jpg") });

  await speakers.getByRole("button", { name: "Next speakers" }).click();
  await expect(speakers.locator("li[data-active='true']")).toContainText(expectedSpeakers[1].name);
  await page.waitForTimeout(1250);
  await page.screenshot({ path: join(dir, "voices-next.jpg") });

  await speakers.getByRole("button", { name: "Go to speaker 4" }).click();
  await expect(speakers.locator("li[data-active='true']")).toContainText(expectedSpeakers[3].name);
  await page.waitForTimeout(1550);
  if (info.project.name !== "390") {
    await speakers.getByRole("button", { name: `Select ${expectedSpeakers[5].name}`, exact: false }).click();
    await expect(speakers.locator("li[data-active='true']")).toContainText(expectedSpeakers[5].name);
    await page.waitForTimeout(1550);
  }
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
