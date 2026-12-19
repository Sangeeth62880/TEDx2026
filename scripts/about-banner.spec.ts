import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { aboutBanner } from "../src/config/about";
import { enterExperience } from "./intro";

const output = process.env.TEDX_ABOUT_BANNER_DIR ?? "test-results/about-banner";
const track = "[data-about-banner]";

const toAbout = (page: Page) => page.evaluate(() => window.scrollTo(0, document.getElementById("about")!.getBoundingClientRect().top + scrollY));
const offset = (page: Page) => page.locator(track).evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m41);

async function checkLoop(page: Page) {
  const loop = await page.locator(track).evaluate(node => {
    const sets = [...node.children].map(set => set.getBoundingClientRect());
    const animation = node.getAnimations()[0];
    const duration = Number(animation.effect!.getComputedTiming().duration);
    const style = getComputedStyle(node);
    const crosses = [...node.querySelectorAll("svg")].map(svg => {
      const box = svg.getBoundingClientRect(), range = document.createRange();
      range.selectNodeContents(svg.previousSibling!);
      const next = svg.parentElement!.nextElementSibling ?? svg.parentElement!.parentElement!.nextElementSibling?.firstElementChild;
      if (!next) return undefined;
      // The text box includes the letter spacing after its last letter.
      return { before: box.left - range.getBoundingClientRect().right + parseFloat(style.letterSpacing), after: next.getBoundingClientRect().left - box.right };
    }).filter(gap => gap !== undefined);
    return {
      width: sets[0].width, periods: sets.slice(1).map((set, i) => set.left - sets[i].left), total: node.getBoundingClientRect().width,
      shift: -parseFloat(style.getPropertyValue("--banner-shift")), duration, window: innerWidth, font: parseFloat(style.fontSize), crosses,
    };
  });
  for (const period of loop.periods) expect(Math.abs(period - loop.shift)).toBeLessThan(.05);
  expect(Math.abs(loop.width - loop.shift)).toBeLessThan(.05);
  expect(loop.shift / (loop.duration / 1000)).toBeCloseTo(aboutBanner.speedPxPerS, 1);
  expect(loop.total - loop.shift).toBeGreaterThanOrEqual(2 * loop.window - 1);
  for (const gap of loop.crosses) {
    expect(Math.abs(gap.before - 2.5 * loop.font)).toBeLessThan(.2);
    expect(Math.abs(gap.after - 2.5 * loop.font)).toBeLessThan(.2);
  }
}

test("the banner loops seamlessly at a constant speed and pauses off screen", async ({ page }, info) => {
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await enterExperience(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(track)).toHaveCSS("animation-play-state", "paused");

  await toAbout(page);
  await expect(page.locator(track)).toHaveCSS("animation-play-state", "running");
  await page.waitForTimeout(900);
  await checkLoop(page);
  const speed = await page.locator(track).evaluate(async node => {
    const x = () => new DOMMatrix(getComputedStyle(node).transform).m41;
    const clock = () => Number(document.timeline.currentTime);
    await new Promise(requestAnimationFrame);
    const x0 = x(), t0 = clock();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await new Promise(requestAnimationFrame);
    return (x() - x0) / (clock() - t0) * 1000;
  });
  expect(Math.abs(speed + aboutBanner.speedPxPerS)).toBeLessThan(1);
  await page.screenshot({ path: join(dir, "banner.png") });

  const box = (await page.locator(track).locator("..").boundingBox())!;
  // Hovering changes nothing, and it stays inside About.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator(track)).toHaveCSS("animation-play-state", "running");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.evaluate(() => window.scrollTo(0, document.getElementById("journey")!.getBoundingClientRect().top + scrollY + innerHeight));
  await expect(page.locator(track)).toHaveCSS("animation-play-state", "paused");
  const parked = await offset(page);
  await page.waitForTimeout(500);
  expect(await offset(page)).toBe(parked);
  await toAbout(page);
  await expect(page.locator(track)).toHaveCSS("animation-play-state", "running");

  // Last, because a script's pause() overrides the CSS play state from then on.
  // Restarting the loop must change the picture less than one normal 60 fps frame of movement does.
  const frame = async (name: string, ms: number) => {
    await page.locator(track).evaluate((node, ms) => {
      const animation = node.getAnimations()[0];
      animation.pause();
      animation.currentTime = ms < 0 ? Number(animation.effect!.getComputedTiming().duration) + ms : ms;
    }, ms);
    return sharp(await page.screenshot({ clip: box, path: join(dir, `${name}.png`) })).removeAlpha().raw().toBuffer();
  };
  const start = await frame("loop-start", 0), end = await frame("loop-end", -.001), next = await frame("loop-next", 1000 / 60);
  const difference = (a: Buffer, b: Buffer) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
  const seam = difference(start, end), step = difference(start, next);
  console.log(info.project.name, `speed ${speed.toFixed(2)} px/s, seam ${seam.toFixed(3)}, one frame ${step.toFixed(3)}`);
  expect(step).toBeGreaterThan(0);
  expect(seam).toBeLessThan(step);

  // Re-measured on resize.
  await page.setViewportSize({ width: 2560, height: 1000 });
  await page.waitForTimeout(400);
  await checkLoop(page);
  expect(errors).toEqual([]);
});

test("reduced motion shows one still, centred line", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await toAbout(page);
  await page.waitForTimeout(600);
  const still = await page.locator(track).evaluate(node => {
    const view = node.parentElement!.getBoundingClientRect(), box = node.getBoundingClientRect();
    return {
      animations: node.getAnimations().length, visible: [...node.children].filter(set => set.getBoundingClientRect().width).length,
      off: box.left + box.width / 2 - (view.left + view.width / 2), height: view.height, line: parseFloat(getComputedStyle(node).lineHeight),
    };
  });
  expect(still.animations).toBe(0);
  expect(still.visible).toBe(1);
  expect(Math.abs(still.off)).toBeLessThan(1);
  expect(Math.abs(still.height - still.line)).toBeLessThan(1);
  await mkdir(join(output, info.project.name), { recursive: true });
  await page.screenshot({ path: join(output, info.project.name, "reduced.png") });
});
