import { enterExperience } from "./intro";
import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_ABOUT_DIR ?? "test-results/about";

async function go(page: Page, y: number) {
  await page.evaluate(y => window.scrollTo(0, y), y);
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

test("T1 and T2 retain the shared canvas from figure to lattice to ruler", async ({ page }, info) => {
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await enterExperience(page);
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  const hudLabel = page.locator("[data-hud-section] span").last();
  await hudLabel.evaluate(node => {
    const samples: string[] = [];
    new MutationObserver(() => {
      const value = node.textContent ?? "";
      samples.push(value);
      node.dataset.samples = JSON.stringify(samples);
    }).observe(node, { childList: true });
  });
  const hero = await page.locator("#hero").boundingBox();
  const about = await page.locator("#about").boundingBox();
  const height = page.viewportSize()!.height;
  for (const percent of [0, 25, 50, 75, 100]) {
    await go(page, hero!.y + hero!.height * percent / 100);
    await page.screenshot({ path: join(dir, `t1-${percent}.png`) });
  }
  await go(page, about!.y);
  await expect(page.locator("[data-hud-section]")).toHaveText(/02 \/ BASELINE/);
  const words = page.locator("#about [data-word]");
  await expect(words.last()).toHaveCSS("opacity", "1");
  for (const percent of [0, 50, 100]) {
    await go(page, about!.y + about!.height - height * (.68 - .54 * percent / 100));
    await page.screenshot({ path: join(dir, `t2-${percent}.png`) });
    if (percent === 50) {
      const alphas = await words.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).opacity));
      expect(new Set(alphas).size).toBeGreaterThan(1);
      expect(alphas.every(alpha => ["0", "0.25", "0.5", "0.75", "1"].includes(alpha))).toBe(true);
    }
  }
  await expect(words.last()).toHaveCSS("opacity", "0");
  const samples = JSON.parse(await hudLabel.getAttribute("data-samples") ?? "[]") as string[];
  expect(samples.some(text => text.length === 8 && text !== siteCopy.baselineName)).toBe(true);
  await writeFile(join(dir, "hud.json"), JSON.stringify(samples, null, 2) + "\n");
  await expect(page.locator("body > canvas[data-hero-ready]")).toHaveCount(1);
  await go(page, about!.y);
  await expect(words.last()).toHaveCSS("opacity", "1");
});
