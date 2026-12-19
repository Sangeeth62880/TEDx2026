import { expect, test, type Browser, type BrowserContextOptions } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const isolatedCanvas = "body > :not(canvas), body > :not(canvas) * { visibility: hidden !important }";
const green = "html, body { background: #00ff00 !important }";
type Layer = "field" | "calm" | "figure" | "word";

function linear(value: number) {
  const channel = value / 255;
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
}

function luminance(pixels: Buffer, i: number) {
  return .2126 * linear(pixels[i]) + .7152 * linear(pixels[i + 1]) + .0722 * linear(pixels[i + 2]);
}

async function layer(browser: Browser, context: BrowserContextOptions, url: string, name: Layer) {
  const page = await browser.newPage(context);
  const mask = name === "figure" || name === "word";
  try {
    if (mask) await page.addInitScript(kind => {
      const prototype = WebGL2RenderingContext.prototype;
      const locate = prototype.getUniformLocation;
      const upload = prototype.uniform1f;
      const ground = new WeakSet<WebGLProgram>();
      const muted = new WeakMap<WebGLUniformLocation, number>();
      prototype.getUniformLocation = function (program, name) {
        const address = locate.call(this, program, name);
        if (name === "uRadius") ground.add(program);
        if (address && ground.has(program) && name === "uOpacity") muted.set(address, 0);
        if (address && kind === "word" && name === "uDissolve") muted.set(address, 1);
        if (address && kind === "figure" && name === "uEntry") muted.set(address, 0);
        return address;
      };
      prototype.uniform1f = function (address, value) {
        upload.call(this, address, address ? muted.get(address) ?? value : value);
      };
    }, name);
    await page.goto(`${url}/?quality=high&bg=${mask ? "calm" : name}`);
    await page.waitForFunction(() => performance.getEntriesByName("calibration:released").length > 0, null, { timeout: 20_000 });
    await expect(page.locator("canvas[data-hero-lettering]")).toHaveCount(1);
    if (name === "field") await expect(page.locator("canvas[data-attention-field]")).toHaveCount(1);
    const bounds = (await page.locator("#hero").boundingBox())!;
    const screenshot = await page.screenshot({ style: isolatedCanvas + (mask ? green : "") });
    const { data, info } = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, bounds };
  } finally {
    await page.close();
  }
}

test("the Attention Field stays below the figure luminance and preserves the approved pixels", async ({ browser }, info) => {
  test.skip(info.project.name === "1920", "The mask comparison uses the desktop and mobile review sizes.");
  const settings = info.project.use;
  const context = {
    viewport: settings.viewport, isMobile: settings.isMobile, hasTouch: settings.hasTouch,
    reducedMotion: "reduce" as const, deviceScaleFactor: 1,
  };
  const url = settings.baseURL!;
  const field = await layer(browser, context, url, "field");
  const calm = await layer(browser, context, url, "calm");
  const figure = await layer(browser, context, url, "figure");
  const word = await layer(browser, context, url, "word");
  const isForeground = (bytes: Buffer, i: number) => bytes[i] !== 0 || bytes[i + 1] !== 255 || bytes[i + 2] !== 0;
  let marks = 0, figurePixels = 0, wordPixels = 0, figureDiff = 0, wordDiff = 0;
  let figureLight = 0, peakMark = 0, peakFigure = 0;
  const { x, y, width, height } = field.bounds;
  for (let row = Math.ceil(y + 2); row < y + height - 2; row++) {
    for (let col = Math.ceil(x + 2); col < x + width - 2; col++) {
      const i = 3 * (row * field.width + col);
      const changed = field.data[i] !== calm.data[i] ||
        field.data[i + 1] !== calm.data[i + 1] || field.data[i + 2] !== calm.data[i + 2];
      const portraitInk = isForeground(figure.data, i);
      const titleInk = isForeground(word.data, i);
      if (portraitInk) {
        const light = luminance(calm.data, i);
        figureLight += light;
        peakFigure = Math.max(peakFigure, light);
        figurePixels++;
        if (changed) figureDiff++;
      }
      if (titleInk) {
        wordPixels++;
        if (changed) wordDiff++;
      }
      if (changed && !portraitInk && !titleInk) {
        marks++;
        peakMark = Math.max(peakMark, luminance(field.data, i));
      }
    }
  }
  const figureMean = figureLight / figurePixels;
  const dominance = figureMean / peakMark;
  const output = "test-results/hero-field";
  await mkdir(output, { recursive: true });
  await writeFile(join(output, `dominance-${info.project.name}.json`), JSON.stringify({
    marks, figurePixels, wordPixels, figureDiff, wordDiff, figureMean, peakMark, peakFigure, dominance,
  }, null, 2));
  expect(figurePixels).toBeGreaterThan(1000);
  expect(wordPixels).toBeGreaterThan(1000);
  expect(marks).toBeGreaterThan(1000);
  expect(figureDiff).toBe(0);
  expect(wordDiff).toBe(0);
  expect(peakMark / peakFigure).toBeLessThanOrEqual(.15);
  // 6 until the owner asked for brighter lines (fieldOpacity and fieldLight in heroColor.ts).
  expect(dominance).toBeGreaterThanOrEqual(5);
});

for (const still of [false, true])
  test(`the lines ${still ? "ignore the mouse with reduced motion" : "brighten around the mouse"}`, async ({ browser }, info) => {
    test.skip(info.project.name !== "1440", "Hover needs one desktop viewport.");
    const { viewport, baseURL } = info.project.use;
    const page = await browser.newPage({ viewport, reducedMotion: still ? "reduce" : "no-preference" });
    await page.goto(`${baseURL}/?quality=high`);
    await page.waitForFunction(() => performance.getEntriesByName("calibration:released").length > 0, null, { timeout: 20_000 });
    await page.waitForTimeout(2500);
    const light = async () => {
      const clip = { x: 340, y: 230, width: 160, height: 160 };
      const { data } = await sharp(await page.screenshot({ clip, style: isolatedCanvas })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      return data.reduce((sum, value) => sum + value, 0) / data.length;
    };
    await page.mouse.move(80, 800);
    await page.waitForTimeout(800);
    const away = await light();
    await page.mouse.move(420, 310, { steps: 5 });
    await page.waitForTimeout(800);
    const near = await light();
    if (still) expect(near).toBe(away);
    else expect(near).toBeGreaterThan(away + .3);
    await page.close();
  });
