import { enterExperience } from "./intro";
import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { aboutBanner } from "../src/config/about";
import { content, siteCopy } from "../src/content/content";

const output = process.env.TEDX_ABOUT_DIR ?? "test-results/about";

async function go(page: Page, y: number, wait = 350) {
  await page.evaluate(y => window.scrollTo(0, y), y);
  await page.waitForTimeout(wait);
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

/**
 * Red-dominant pixels inside the About panel: the X. Counted by dominance rather than full strength, so the X's
 * .85–1 opacity breathing does not move the count between samples.
 */
async function redPixels(page: Page) {
  const box = (await page.locator("#baseline-field").boundingBox())!;
  const view = page.viewportSize()!;
  const y = Math.max(0, box.y), bottom = Math.min(view.height, box.y + box.height);
  if (bottom - y < 2) return 0;
  const shot = await page.screenshot({ clip: { x: box.x, y, width: box.width, height: bottom - y } });
  const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  let red = 0;
  for (let i = 0; i < data.length; i += info.channels) if (data[i] - Math.max(data[i + 1], data[i + 2]) > 60) red++;
  return red;
}

test("About keeps real text, a decorative canvas and one red x", async ({ page }) => {
  await page.goto("/");
  await enterExperience(page);
  const statement = page.locator("#about [data-about-text]");
  await expect(statement).toHaveText(content.about.statement);
  await expect(page.locator("#about h2")).toHaveText(siteCopy.baseline);
  await expect(page.locator("#about").getByText(aboutBanner.banner.join(" · "), { exact: true })).toBeAttached();
  const marked = statement.locator("span[class*=markX]");
  await expect(marked).toHaveCount(1);
  await expect(marked).toHaveText("x");
  await expect(marked).toHaveCSS("color", "rgb(224, 45, 45)");
  await expect(page.locator("#baseline-field canvas")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#baseline-field").getByText(siteCopy.baselineField)).toBeAttached();
  await expect(page.locator("[data-hunt], [data-hunt-count]")).toHaveCount(0);
});

test("dust builds the X, a scan line hands over to Journey, the bar forms on arrival, and it all reverses", async ({ page }, info) => {
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await enterExperience(page);
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  const height = page.viewportSize()!.height;
  const top = (selector: string) => page.locator(selector).evaluate(node => node.getBoundingClientRect().top + scrollY);
  const about = await top("#about"), journey = await top("#journey");
  const bar = page.locator("[data-journey-transport]"), line = page.locator("[class*=scanLine]");
  const clip = (selector: string) => page.locator(selector).evaluate(node => (node as HTMLElement).style.clipPath);

  await go(page, about - height * .55);
  const building = await redPixels(page);
  await go(page, about, 900);
  const built = await redPixels(page);
  await page.screenshot({ path: join(dir, "x-built.png") });
  // At rest the overlay is idle: no dust transition and the X is complete. The scan line is hidden.
  await expect(page.locator("canvas[data-hero-ready]")).not.toHaveAttribute("data-dust-transition");
  expect(built).toBeGreaterThan(building);
  expect(built).toBeGreaterThan(150);
  await expect(line).toHaveCSS("opacity", "0");

  // Halfway: the line is on screen, About is cut to its right and Journey to its left. No dust flies.
  await go(page, journey - height * .5);
  await expect(line).toHaveCSS("opacity", "1");
  expect(await clip("#about > div")).toContain("inset");
  expect(await clip("#journey")).toContain("inset");
  await expect(page.locator("canvas[data-hero-ready]")).not.toHaveAttribute("data-dust-transition");
  await expect(bar).not.toHaveAttribute("data-formed");

  // Journey in place: nothing is clipped. The bar forms only once it is in view: here where Journey pins, at the end
  // of the list on phones.
  await go(page, journey, 100);
  expect(await clip("#journey")).toBe("");
  await expect(line).toHaveCSS("opacity", "0");
  if (page.viewportSize()!.width < 768) {
    await expect(bar).not.toHaveAttribute("data-formed");
    await go(page, await bar.evaluate(node => node.getBoundingClientRect().bottom + scrollY) - height + 20, 100);
  }
  await expect(bar).toHaveAttribute("data-formed", "", { timeout: 2000 });

  // Back up: About is whole again, the X is red again and the bar unforms below the window.
  await go(page, about, 900);
  expect(await clip("#about > div")).toBe("");
  expect(Math.abs(await redPixels(page) - built)).toBeLessThan(built * .25);
  await expect(bar).not.toHaveAttribute("data-formed");
  await go(page, 0, 900);
  await go(page, about, 900);
  expect(Math.abs(await redPixels(page) - built)).toBeLessThan(built * .25);
  await writeFile(join(dir, "x-pixels.json"), JSON.stringify({ building, built }, null, 2) + "\n");
  expect(errors).toEqual([]);
});

test("reduced motion shows the static grid and X with readable text", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#baseline-field").scrollIntoViewIfNeeded();
  await expect(page.locator("#about [data-about-text]")).toHaveCSS("opacity", "1");
  // The static draw follows the debounced relayout, so poll rather than sample once.
  await expect.poll(() => redPixels(page), { timeout: 3000 }).toBeGreaterThan(150);
  await page.screenshot({ path: join(output, info.project.name, "reduced-about.png") });
});
