import { test, expect } from "@playwright/test";
import { join } from "node:path";
import { content } from "../src/content/content";
import { enterExperience } from "./intro";

const output = process.env.TEDX_TEAM_DIR ?? "test-results/team";

test("Team keeps its image and caption in reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#team img").first()).toHaveAccessibleName(content.team[0].name);
  await expect(page.locator("#team figcaption")).toHaveCount(content.team.length);
  await expect(page.locator("[data-team-lens]")).toHaveCount(0);
  await expect(page.locator("#team canvas:visible")).toHaveCount(0);
});

test("Team paints visible portraits on the persistent canvas", async ({ page }, info) => {
  await page.goto("/?perf");
  await enterExperience(page);
  const team = page.locator("#team");
  await team.locator("[data-dust-image]").first().scrollIntoViewIfNeeded();
  await expect(team.locator("[data-dust-painted]").first()).toBeVisible();
  await expect(page.locator("body > canvas[data-media-painted]")).toHaveCount(1);
  await expect(team.locator("canvas")).toHaveCount(0);
  await expect(team.getByRole("img")).toHaveCount(content.team.filter(member => member.photo).length);
  await expect(page.locator("[data-perf-overlay]")).toHaveText(/\([1-9]\d* media\)/);
  await page.screenshot({ path: join(output, info.project.name, "team.jpg") });
  await page.locator("#hero").scrollIntoViewIfNeeded();
  await expect(team.locator("[data-dust-painted]")).toHaveCount(0);
});
