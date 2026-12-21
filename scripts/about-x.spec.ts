import { enterExperience } from "./intro";
import { test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

// Captures the Hero → About → Journey sequence. TEDX_ABOUT_X_DIR picks the folder (before/after).
const output = process.env.TEDX_ABOUT_X_DIR ?? "test-results/about-x";

async function settle(page: Page, y: number) {
  await page.evaluate(y => window.scrollTo(0, y), y);
  await page.waitForTimeout(450);
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

test("about anomaly X captures @shots", async ({ page }, info) => {
  test.skip(info.project.name === "1920");
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await enterExperience(page);
  await page.waitForTimeout(800);
  const height = page.viewportSize()!.height;
  const offset = (selector: string) => page.locator(selector).evaluate(node => node.getBoundingClientRect().top + scrollY);
  const about = await offset("#about");
  const aboutHeight = await page.locator("#about").evaluate(node => node.getBoundingClientRect().height);
  const journey = await offset("#journey");
  // Outro window: Journey top 95% → 5% (the scan line crosses the screen), then the timeline bar forms in view.
  const leave = (t: number) => journey - height * (.95 - .9 * t);
  const stops: [string, number][] = [
    ["01-hero-exit-40", about - height * .6],
    ["02-hero-exit-70", about - height * .35],
    ["03-about-enter", about - height * .2],
    ["04-about-rest", about],
    ["05-about-hold", about + Math.max(0, aboutHeight - height) * .5],
    ["06-about-leave-30", leave(.3)],
    ["07-about-leave-70", leave(.7)],
    ["08-journey-arrive", leave(1)],
    ["09-journey-pinned", journey],
  ];
  for (const [name, y] of stops) {
    await settle(page, Math.max(0, y));
    await page.screenshot({ path: join(dir, `${name}.png`) });
  }
  // Reverse back up through both transitions.
  // The bar forms on its own clock once in view: go back above it (it unforms), then catch it mid-formation and settled.
  await settle(page, leave(.3));
  await page.evaluate(y => window.scrollTo(0, y), journey);
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(dir, "10-bar-forming.png") });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: join(dir, "11-bar-formed.png") });
  for (const [name, y] of [...stops].reverse().slice(1, 6)) {
    await settle(page, Math.max(0, y));
    await page.screenshot({ path: join(dir, `reverse-${name}.png`) });
  }
});
