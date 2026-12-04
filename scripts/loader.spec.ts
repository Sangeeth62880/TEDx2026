import { test, expect, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { artwork } from "../src/content/content";

declare global {
  interface Window { dustCaptureTime: number; submittedDustTime: number }
}

const out = process.env.TEDX_DUST_DIR ?? "test-results/dust";
const key = "tedxcusat:calibrated";
const loader = (page: Page) => page.locator(".calibration");
const skip = (page: Page) => page.getByRole("button", { name: "SKIP", exact: true });

async function installClock(page: Page) {
  await page.addInitScript(() => {
    window.dustCaptureTime = 1000;
    Object.defineProperty(performance, "now", { value: () => window.dustCaptureTime });
    const entries = performance.getEntriesByName.bind(performance);
    performance.getEntriesByName = (name, type) => name === "first-contentful-paint" ? [] : entries(name, type);
  });
}

async function clock(page: Page, ms: number) {
  await page.evaluate(async ms => {
    window.dustCaptureTime = 1000 + ms;
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
  }, ms);
}

async function scrolls(page: Page) {
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/lenis-stopped/);
  await expect(html).not.toHaveCSS("overflow-y", "hidden");
  await page.evaluate(() => window.scrollTo({ top: 220, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
}

test("deterministic logo, figure and hero hand-off frames", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Loader captures use the desktop and mobile reference widths.");
  test.setTimeout(120_000);
  const dir = join(out, info.project.name);
  await mkdir(dir, { recursive: true });
  await installClock(page);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const getLocation = gl.getUniformLocation;
    const uniform = gl.uniform1f;
    const draw = gl.drawArrays;
    const timers = new WeakSet<WebGLUniformLocation>();
    let time = -1;
    gl.getUniformLocation = function (program, name) {
      const location = getLocation.call(this, program, name);
      if (location && name === "uTime") timers.add(location);
      return location;
    };
    gl.uniform1f = function (location, value) {
      if (location && timers.has(location)) time = value;
      uniform.call(this, location, value);
    };
    gl.drawArrays = function (mode, first, count) {
      if (mode === this.POINTS && (this.canvas as HTMLCanvasElement).dataset.heroReady)
        window.submittedDustTime = time;
      draw.call(this, mode, first, count);
    };
  });
  await page.goto("/?loader=full&quality=high");
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator(".calibration-logo[data-resolve='0.000']")).toHaveCount(1);
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  const box = (await page.locator(".calibration-logo").boundingBox())!;
  const plane = (await page.locator("#hero-plane").boundingBox())!;
  const frames = new Map<number, Buffer>();
  for (const ms of [0, 600, 1490, 1500, 2600, 3300, 3500, 3600, 3800, 4400, 5000, 5600, 5983, 6000, 6017, 6100, 6383, 6400, 6417, 6500]) {
    await clock(page, ms);
    if (ms >= 1490 && ms < 6400) {
      // Under SwiftShader the renderer can still be waiting on the previous GPU frame.
      await page.waitForFunction(ms => Math.abs(window.submittedDustTime * 1000 - ms) < .5, ms);
    }
    if (ms === 1490) await expect(skip(page)).toBeHidden();
    if (ms === 1500) await expect(skip(page)).toBeVisible();
    if (ms === 3300) await expect(loader(page).locator("output")).toHaveText("100");
    if (ms === 3500) await expect(loader(page)).toHaveAttribute("data-slice", "");
    if (ms === 3600) await expect(loader(page)).not.toHaveAttribute("data-slice", "");
    frames.set(ms, await page.screenshot({ path: join(dir, `${ms}.png`) }));
  }
  await expect(loader(page)).toHaveCount(0);
  const region = (box: { x: number; y: number; width: number; height: number }) => ({
    left: Math.ceil(box.x), top: Math.ceil(box.y), width: Math.floor(box.width) - 1, height: Math.floor(box.height) - 1,
  });
  const logoRegion = region(box);
  const logo = await sharp("public" + artwork.logo.src).resize(logoRegion.width, logoRegion.height, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const pixels = (ms: number, crop: ReturnType<typeof region>) =>
    sharp(frames.get(ms)).extract(crop).removeAlpha().raw().toBuffer();
  async function logoIoU(ms: number) {
    const held = await pixels(ms, logoRegion);
    let intersection = 0, union = 0;
    for (let i = 0; i < logoRegion.width * logoRegion.height; i++) {
      const expected = logo[4 * i + 3] > 127;
      const visible = Math.max(held[i * 3], held[i * 3 + 1], held[i * 3 + 2]) > 100;
      if (expected && visible) intersection++;
      if (expected || visible) union++;
    }
    return intersection / union;
  }
  const iou = await logoIoU(3300);
  const earlyIoU = await logoIoU(2600);
  async function diff(a: number, b: number, crop = region(plane)) {
    const [first, second] = await Promise.all([pixels(a, crop), pixels(b, crop)]);
    let sum = 0;
    for (let i = 0; i < first.length; i++) sum += Math.abs(first[i] - second[i]);
    return sum / first.length / 255;
  }
  const differences = await Promise.all([[5983, 6000], [6000, 6017], [6383, 6400], [6400, 6417]].map(([a, b]) => diff(a, b)));
  const heldDifference = await diff(3300, 3800, logoRegion);
  const sliceDifference = await diff(3300, 3500, logoRegion);
  await writeFile(join(dir, "continuity.json"), JSON.stringify({ iou, earlyIoU, heldDifference, sliceDifference, meanAbsoluteDifferences: differences, threshold: .025 }, null, 2));
  expect(iou).toBeGreaterThan(.6);
  expect(earlyIoU).toBeGreaterThan(.6);
  expect(heldDifference).toBeLessThan(.002);
  expect(sliceDifference).toBeGreaterThan(.005);
  expect(Math.max(...differences)).toBeLessThan(.025);
  await scrolls(page);
});

test("cold, warm, and repeat real durations release Lenis once", async ({ page }, info) => {
  test.setTimeout(100_000);
  const dir = join(out, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.addInitScript(() => {
    let releases = 0, wasStopped = false;
    new MutationObserver(() => {
      const root = document.documentElement;
      const stopped = root.classList.contains("lenis-stopped");
      if (wasStopped && !stopped) root.dataset.loaderReleases = String(++releases);
      wasStopped = stopped;
    }).observe(document, { attributes: true, attributeFilter: ["class"], subtree: true });
  });
  async function measure() {
    await expect(loader(page)).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator("html")).toHaveAttribute("data-loader-releases", "1");
    await scrolls(page);
    return page.evaluate(() => {
      const mark = (name: string) => performance.getEntriesByName(name).at(-1)!.startTime;
      const paint = mark("first-contentful-paint");
      return { ms: mark("calibration:released") - paint, gateMs: mark("calibration:gate") - paint,
        releases: Number(document.documentElement.dataset.loaderReleases) };
    });
  }
  await page.goto("/?loader=full", { waitUntil: "domcontentloaded" });
  const cold = await measure();
  await page.reload({ waitUntil: "domcontentloaded" });
  const warm = await measure();
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const repeat = await measure();
  await writeFile(join(dir, "timing.json"), JSON.stringify({ cold, warm, repeat }, null, 2));
  expect(repeat.ms).toBeGreaterThanOrEqual(2500);
  for (const [run, duration, black] of [[cold, 6400, 600], [warm, 6400, 600], [repeat, 2800, 262.5]] as const) {
    expect(run.releases).toBe(1);
    expect(run.gateMs).toBeGreaterThan(0);
    // An intentionally late gate adds time before the timeline. Concurrent
    // software WebGL tests can create the same startup delay on build hosts.
    const gateWait = Math.max(0, run.gateMs - black);
    expect(Math.abs(run.ms - gateWait - duration)).toBeLessThanOrEqual(200);
    if (process.env.TEDX_LOADER_STRICT_WALL_CLOCK === "1") {
      expect(Math.abs(run.ms - duration)).toBeLessThanOrEqual(200);
    }
  }
});

test("late critical assets extend black without shortening the master", async ({ page }) => {
  await installClock(page);
  let releaseDepth!: () => void;
  const pendingDepth = new Promise<void>(resolve => { releaseDepth = resolve; });
  await page.route(`**${artwork.hero.depth}`, async route => { await pendingDepth; await route.continue(); }, { times: 1 });
  await page.goto("/?loader=full", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  await clock(page, 2000);
  await page.evaluate(() => {
    dispatchEvent(new PointerEvent("pointerdown"));
    dispatchEvent(new Event("scroll"));
  });
  await expect(skip(page)).toBeHidden();
  await expect(loader(page).locator("output")).not.toHaveText("000");
  releaseDepth();
  await expect(loader(page)).toHaveAttribute("data-still", "false");
  await clock(page, 7790);
  await expect(loader(page)).toHaveCount(1);
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  await clock(page, 7801);
  await expect(loader(page)).toHaveCount(0);
  await scrolls(page);
});

test("Skip settles before unlocking and preserves first-visit mode", async ({ page }, info) => {
  await installClock(page);
  await page.goto("/?loader=full");
  await expect(page.locator(".calibration-logo[data-resolve='0.000']")).toHaveCount(1);
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  await clock(page, 600);
  await clock(page, 1900);
  await skip(page).click();
  await clock(page, 2150);
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  await expect(page.locator("html")).toHaveCSS("--entry", "0");
  await mkdir(join(out, info.project.name), { recursive: true });
  if (info.project.name !== "1920") await page.screenshot({ path: join(out, info.project.name, "skip-gather.png") });
  await clock(page, 2550);
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  await clock(page, 2800);
  await expect(loader(page)).toHaveCount(0);
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
  await scrolls(page);
});

test("review modes hold and slow the master clock and L shows the active beat", async ({ page }) => {
  await installClock(page);
  for (const mode of ["hold", "slow"]) {
    await page.goto(`/?loader=${mode}`);
    await expect(page.locator(".calibration-logo[data-resolve='0.000']")).toHaveCount(1);
    await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
    await clock(page, 1200);
    await clock(page, 12000);
    await page.keyboard.press("L");
    const panel = loader(page).locator(".calibration-debug");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(mode === "hold" ? "LOGO HOLD" : "HERO HAND-OFF");
    await expect(loader(page)).toHaveCount(1);
    await page.keyboard.press("l");
    await expect(panel).toBeHidden();
  }
});

test("reduced motion fades for 1.2 seconds without drawing dust", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await installClock(page);
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype;
    const draw = prototype.drawArrays;
    prototype.drawArrays = function(mode, first, count) {
      if (mode === this.POINTS) document.documentElement.dataset.drewPoints = "true";
      draw.call(this, mode, first, count);
    };
  });
  await page.goto("/?loader=full&quality=high");
  await expect(loader(page)).toHaveAttribute("data-still", "true");
  await clock(page, 600);
  await expect(page.locator(".calibration-logo")).toHaveCSS("opacity", "0.5");
  await mkdir(join(out, info.project.name), { recursive: true });
  if (info.project.name !== "1920") await page.screenshot({ path: join(out, info.project.name, "reduced-600.png") });
  await clock(page, 1200);
  await expect(loader(page)).toHaveCount(0);
  expect(await page.locator("html").getAttribute("data-drew-points")).toBeNull();
  await scrolls(page);
});
