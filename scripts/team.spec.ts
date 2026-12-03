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

test("Team uploads the real roster to a bounded atlas", async ({ page }, info) => {
  await page.goto("/");
  await enterExperience(page);
  const team = page.locator("#team");
  const portrait = team.locator("img").first();
  await portrait.scrollIntoViewIfNeeded();
  const canvas = team.locator("[data-team-lens]");
  await expect(canvas).toHaveAttribute("data-atlas", new RegExp("x" + content.team.length + "$"), { timeout: 15000 });
  const [width, height] = (await canvas.getAttribute("data-atlas"))!.split("x").map(Number);
  expect(Math.max(width, height)).toBeLessThanOrEqual(4096);
  await expect(team.getByRole("img")).toHaveCount(content.team.length);
  await page.screenshot({ path: join(output, info.project.name, "team.jpg") });
});
