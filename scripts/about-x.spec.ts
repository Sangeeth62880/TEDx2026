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
  // Exit window: Journey top 70% → −20% where it pins (timeline bar), → 30% on mobile (first year).
  const exitEnd = page.viewportSize()!.width >= 768 ? -.2 : .3;
  const leave = (t: number) => journey - height * (.7 + (exitEnd - .7) * t);
  const stops: [string, number][] = [
    ["01-hero-exit-40", about - height * .6],
    ["02-hero-exit-70", about - height * .35],
    ["03-about-enter", about - height * .2],
    ["04-about-rest", about],
    ["05-about-hold", about + Math.max(0, aboutHeight - height) * .5],
    ["06-about-leave-30", leave(.3)],
    ["07-about-leave-70", leave(.7)],
    ["08-journey-arrive", leave(1)],
  ];
  for (const [name, y] of stops) {
    await settle(page, Math.max(0, y));
    await page.screenshot({ path: join(dir, `${name}.png`) });
  }
  // Reverse back up through both transitions.
  for (const [name, y] of [...stops].reverse().slice(1, 5)) {
    await settle(page, Math.max(0, y));
    await page.screenshot({ path: join(dir, `reverse-${name}.png`) });
  }
});
