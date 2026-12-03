import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import chromiumFlags from "./chromium.json";
test.use({ launchOptions: { args: [...chromiumFlags, "--enable-precise-memory-info"] } });
import { artwork } from "../src/content/content";

declare global {
  interface Window { dustCaptureTime: number }
}
const out = process.env.TEDX_DUST_DIR ?? "test-results/dust";
test("Act 0 logo mask, figure formation and hand-off", async ({ page, isMobile }, info) => {
  test.skip(isMobile, "Touch-first entry loads the shader on engagement.");
  test.setTimeout(100_000);
  const dir = join(out, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.dustCaptureTime = 1000;
    window.requestAnimationFrame = cb => raf(() => cb(window.dustCaptureTime));
  });
  await page.goto("/");
  const loader = page.locator(".calibration");
  await expect(loader).toHaveAttribute("data-still", "false", { timeout: 20_000 });
  const box = await page.locator(".calibration-logo").boundingBox();
  const frames = new Map<number, Buffer>();
  for (const ms of [0, 800, 1600, 2200, 3000, 3600, 3783, 3800, 3817, 4000, 4183, 4200, 4217, 4500]) {
    await page.evaluate(async ms => {
      window.dustCaptureTime = 1000 + ms;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }, ms);
    frames.set(ms, await page.screenshot({ path: join(dir, `${ms}.png`) }));
  }
  await expect(loader).toHaveCount(0);
  const width = Math.round(box!.width), height = Math.round(box!.height);
  const logo = await sharp("public" + artwork.logo.src).resize(width, height, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const held = await sharp(frames.get(2200)).extract({ left: Math.round(box!.x), top: Math.round(box!.y), width, height }).removeAlpha().raw().toBuffer();
  let intersection = 0, union = 0;
  for (let i = 0; i < width * height; i++) {
    const expected = logo[4 * i + 3] > 127;
    const visible = Math.max(held[i * 3], held[i * 3 + 1], held[i * 3 + 2]) > 100;
    if (expected && visible) intersection++;
    if (expected || visible) union++;
  }
  const iou = intersection / union;
  expect(iou).toBeGreaterThan(.6);
  // Evaluate the actual figure plane. Full-screen black margins would dilute a discontinuity.
  const plane = await page.locator("#hero-plane").boundingBox();
  async function diff(a: number, b: number) {
    const buffers = await Promise.all([a, b].map(ms => sharp(frames.get(ms)).extract({
      left: Math.ceil(plane!.x), top: Math.ceil(plane!.y), width: Math.floor(plane!.width) - 1, height: Math.floor(plane!.height) - 1,
    }).removeAlpha().raw().toBuffer()));
    let sum = 0;
    for (let i = 0; i < buffers[0].length; i++) sum += Math.abs(buffers[0][i] - buffers[1][i]);
    return sum / buffers[0].length / 255;
  }
  const differences = await Promise.all([[3783, 3800], [3800, 3817], [4183, 4200], [4200, 4217]].map(([a, b]) => diff(a, b)));
  await writeFile(join(dir, "continuity.json"), JSON.stringify({ iou, meanAbsoluteDifferences: differences, threshold: .025 }, null, 2));
  expect(Math.max(...differences)).toBeLessThan(.025);
});

test("Act 0 real-time budget and revisit", async ({ page, isMobile }, info) => {
  test.skip(isMobile, "Touch-first entry loads the shader on engagement.");
  test.setTimeout(100_000);
  const dir = join(out, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector(".calibration[data-still]") && !document.documentElement.dataset.testIntroStart) {
        document.documentElement.dataset.testIntroStart = String(performance.now());
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-still"] });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const metrics = await page.evaluate(async () => {
    const heap = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    const times: number[] = [], heaps: number[] = [];
    await new Promise<void>(resolve => {
      function frame(now: number) {
        if (document.querySelector(".calibration[data-still]")) {
          times.push(now);
          heaps.push(heap() ?? 0);
        } else if (times.length) return resolve();
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const start = Number(document.documentElement.dataset.testIntroStart ?? times[0]);
    const ms = performance.now() - start;
    return { ms, frames: times.length, fps: 1000 * (times.length - 1) / ms, heapStart: heaps[0], heapPeak: Math.max(...heaps), heapLast: heaps.at(-1), particles: document.querySelector("canvas")?.dataset.dustCount };
  });
  await writeFile(join(dir, "performance.json"), JSON.stringify(metrics, null, 2));
  expect(metrics.ms).toBeGreaterThan(3500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".calibration[data-still]")).toBeAttached();
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 5500 });
  // Exercise Skip while a real asset is pending, without racing the 1.2 s revisit.
  let releaseDepth!: () => void;
  const pendingDepth = new Promise<void>(resolve => { releaseDepth = resolve; });
  await page.route(`**${artwork.hero.depth}`, async route => {
    await pendingDepth;
    await route.continue();
  }, { times: 1 });
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "SKIP" }).click();
    await expect(page.locator(".calibration")).toHaveCount(0);
  } finally {
    releaseDepth();
  }
});

test("reduced motion fades for 600ms without drawing dust", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype;
    const draw = prototype.drawArrays;
    prototype.drawArrays = function(mode, first, count) {
      if (mode === this.POINTS) document.documentElement.dataset.drewPoints = "true";
      draw.call(this, mode, first, count);
    };
    const raf = window.requestAnimationFrame.bind(window);
    window.dustCaptureTime = 1000;
    window.requestAnimationFrame = cb => raf(() => cb(window.dustCaptureTime));
  });
  await page.goto("/");
  const loader = page.locator(".calibration");
  await expect(loader).toHaveAttribute("data-still", "true");
  await page.mouse.wheel(0, 500);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => { window.dustCaptureTime = 1300 });
  await expect(page.locator(".calibration-logo")).toHaveCSS("opacity", "0.5");
  await page.screenshot({ path: join(out, info.project.name, "reduced-300.png") });
  await page.evaluate(() => { window.dustCaptureTime = 1600 });
  await expect(loader).toHaveCount(0);
  expect(await page.locator("html").getAttribute("data-drew-points")).toBeNull();
});
