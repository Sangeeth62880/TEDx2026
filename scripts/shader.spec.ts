import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

const goldenDir = "docs/critiques/P2/golden";
const output = process.env.TEDX_SHADER_DIR ?? "test-results/shader";
const width = 640;
const height = 400;
const pageColor = [14, 13, 15];
const points = [[192, 160], [320, 192], [448, 224]] as const;
const samples = [
  { name: "t0", time: 0 },
  { name: "t1", time: 1 },
  { name: "t2", time: 2 },
  { name: "t4", time: 4 },
  { name: "pointer-left", time: 2, point: points[0] },
  { name: "pointer-middle", time: 2, point: points[1] },
  { name: "pointer-right", time: 2, point: points[2] },
];

const originals = {
  "public/hero/ravi_depth.png": "1e6a7faf9743094bb1451b3c0274a9be8b1d51f245d2ad8db5f4696a71cc5f47",
  "public/hero/ravi_portrait.webp": "4586578fae761bd7e6ca2cd1a6ead193c1caf92f668cdc516baf4b52e8d0724d",
  "src/gl/shaders/portrait.vert": "e203129bccc77cb3f7c41e9407e3857e7685253d2b06d385d4ece75d89a9d333",
  "src/gl/shaders/quad.vert": "e203129bccc77cb3f7c41e9407e3857e7685253d2b06d385d4ece75d89a9d333",
  "src/gl/shaders/portrait.frag": "d4df0f6ca3355675d3f2cc7834ca62da4d13a7292b41d330b9499dbdabe9f19e",
  "src/gl/shaders/warp.frag": "e3f648df3c697d40d9acb64f8d089e3498cc2471712e455a8454636d65db0710",
  "src/gl/shaders/dither.frag": "fa4d4a27641b132e1177ade285940debd6b60df91c54f8169a54a528a0fd2322",
};

function lf(text: string) {
  return text.replace(/\r\n/g, "\n");
}

async function capture(page: Page, time: number, dissolve = 0, reveal = 1) {
  const url = await page.evaluate(options => window.captureHeroFrame!(options), { time, dissolve, reveal });
  return Buffer.from(url.split(",")[1], "base64");
}

function rgb(input: string | Buffer) {
  return sharp(input).removeAlpha().raw().toBuffer();
}

function rgba(input: Buffer) {
  return sharp(input).ensureAlpha().raw().toBuffer();
}

function composite(input: Buffer, backdrop: number[]) {
  const result = Buffer.alloc(input.length / 4 * 3);
  for (let src = 0, dest = 0; src < input.length; src += 4, dest += 3) {
    const alpha = input[src + 3] / 255;
    for (let channel = 0; channel < 3; channel++) {
      result[dest + channel] = Math.round(input[src + channel] * alpha + backdrop[channel] * (1 - alpha));
    }
  }
  return result;
}

function diff(a: Buffer, b: Buffer, tolerance = 0, inRegion = (_pixel: number) => true) {
  let changed = 0;
  let largest = 0;
  let size = 0;
  for (let offset = 0; offset < a.length; offset += 3) {
    if (!inRegion(offset / 3)) continue;
    const delta = Math.max(
      Math.abs(a[offset] - b[offset]),
      Math.abs(a[offset + 1] - b[offset + 1]),
      Math.abs(a[offset + 2] - b[offset + 2]),
    );
    if (delta > tolerance) changed++;
    largest = Math.max(largest, delta);
    size++;
  }
  return { changed, largest, percent: 100 * changed / size };
}

function luminance(data: Buffer, offset: number) {
  return data[offset] * .2126 + data[offset + 1] * .7152 + data[offset + 2] * .0722;
}

// Mean local SSIM over nonoverlapping 8×8 luma windows, with standard K1/K2.
function ssim(reference: Buffer, port: Buffer) {
  if (reference.length !== port.length) {
    throw new Error(`RGB buffer size mismatch: reference=${reference.length}, port=${port.length}`);
  }
  const c1 = (255 * .01) ** 2;
  const c2 = (255 * .03) ** 2;
  let sum = 0;
  for (let top = 0; top < height; top += 8) {
    for (let left = 0; left < width; left += 8) {
      let a = 0, b = 0, aa = 0, bb = 0, ab = 0;
      for (let y = top; y < top + 8; y++) {
        for (let x = left; x < left + 8; x++) {
          const offset = (y * width + x) * 3;
          const l = luminance(reference, offset);
          const r = luminance(port, offset);
          a += l;
          b += r;
          aa += l * l;
          bb += r * r;
          ab += l * r;
        }
      }
      const meanA = a / 64;
      const meanB = b / 64;
      const varianceA = (aa - a * meanA) / 63;
      const varianceB = (bb - b * meanB) / 63;
      const covariance = (ab - a * meanB) / 63;
      sum += ((2 * meanA * meanB + c1) * (2 * covariance + c2)) /
        ((meanA ** 2 + meanB ** 2 + c1) * (varianceA + varianceB + c2));
    }
  }
  return sum / (width * height / 64);
}

function visiblePixels(data: Buffer) {
  const pixels = composite(data, pageColor);
  let visible = 0;
  for (let offset = 0; offset < pixels.length; offset += 3) {
    if (pageColor.some((value, channel) => Math.abs(value - pixels[offset + channel]) > 2)) visible++;
  }
  return visible;
}

function png(data: Buffer) {
  return sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

async function contactSheet(frames: { name: string; reference: Buffer; port: Buffer }[]) {
  const tileWidth = 420;
  const tileHeight = 263;
  const rowHeight = tileHeight + 34;
  const sheetWidth = tileWidth * 2 + 36;
  const sheetHeight = rowHeight * frames.length + 56;
  const label = (x: number, y: number, text: string) =>
    `<text x="${x}" y="${y}" fill="#edece7" font-family="monospace" font-size="14">${text}</text>`;
  const labels = Buffer.from(
    `<svg width="${sheetWidth}" height="${sheetHeight}">${label(12, 26, "REFERENCE · ORIGINAL VITE")}${
      label(tileWidth + 24, 26, "P2 · DEFAULT HOOKS")}${
      frames.map(({ name }, row) => label(12, rowHeight * row + 53, name)).join("")
    }</svg>`,
  );
  const tiles = await Promise.all(frames.flatMap(({ reference, port }, row) =>
    [reference, port].map(async (input, column) => ({
      input: await sharp(input).resize(tileWidth, tileHeight, { fit: "fill" }).png().toBuffer(),
      top: row * rowHeight + 62,
      left: column * (tileWidth + 12) + 12,
    })),
  ));
  await sharp({ create: { width: sheetWidth, height: sheetHeight + 12, channels: 3, background: "#0e0d0f" } })
    .composite([{ input: labels, top: 0, left: 0 }, ...tiles])
    .png().toFile(join(output, "contact-sheet.png"));
}

test.describe("P2 hero shader", () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "1440", "Canonical shader fixture runs once.");
  });

  test("reference assets and shader sources are unchanged", async () => {
    for (const [file, hash] of Object.entries(originals)) {
      const source = file.endsWith("/warp.frag")
        ? lf(await readFile(file, "utf8")).replace("/* shared streak field */\n", lf(await readFile("src/gl/shaders/streak.frag", "utf8")))
        : file.endsWith("/dither.frag")
          ? lf(await readFile(file, "utf8")).replace("/* shared speckle */\n", lf(await readFile("src/gl/shaders/speckle.frag", "utf8")))
          : /\.(vert|frag)$/.test(file)
            ? lf(await readFile(file, "utf8"))
            : await readFile(file);
      expect(createHash("sha256").update(source).digest("hex"), file).toBe(hash);
    }
  });

  test("golden frames, animation, pointer and compositing hooks", async ({ page }) => {
    test.skip(process.env.TEDX_PLAYWRIGHT_SERVER === "production", "The shader laboratory is development-only.");
    page.on("pageerror", err => console.error("PAGEERROR:", err));
    page.on("console", msg => {
      if (msg.type() === "error") console.error("CONSOLE ERROR:", msg.text());
    });
    await mkdir(output, { recursive: true });
    await page.setViewportSize({ width, height });
    await page.goto("/?debug=hero");
    await page.waitForFunction(() => Boolean(window.captureHeroFrame));
    await expect(page.locator("canvas[data-hero-canvas]")).toHaveCSS("pointer-events", "none");
    await expect(page.locator("h1, nav, img")).toHaveCount(0);

    // Live RAF checks also exercise the normal shader-only route.
    await page.waitForTimeout(1100);
    const liveStart = await page.screenshot({ path: join(output, "live-start.png") });
    await page.waitForTimeout(600);
    const liveEnd = await page.screenshot({ path: join(output, "live-end.png") });
    const liveAnimation = diff(await rgb(liveStart), await rgb(liveEnd), 2);
    expect(liveAnimation.percent).toBeGreaterThan(.5);

    const frames: { name: string; reference: Buffer; port: Buffer }[] = [];
    const comparisons: Record<string, { ssim: number; changedPixels: number; maxChannelDelta: number }> = {};
    const portFrames = new Map<string, Buffer>();
    const dims = await page.locator("canvas[data-hero-canvas]").evaluate(el => {
    const c = el as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, rw: r.width, rh: r.height };
});
    let baseline = 0;
    for (const { name, time, point } of samples) {
      if (point) await page.mouse.move(point[0], point[1]);
      const reference = await readFile(join(goldenDir, name + ".png"));
      const actual = await rgba(await capture(page, time));
      if (name === "t2") baseline = visiblePixels(actual);
      const port = composite(actual, [0, 0, 0]);
      portFrames.set(name, port);
      const expected = await rgb(reference);
      const similarity = ssim(expected, port);
      if (Number.isNaN(similarity)) {
        throw new Error(
          `NaN SSIM for ${name}: expected=${expected.length}, port=${port.length}, actual=${actual.length}`,
        );
      }
      const differences = diff(expected, port);
      comparisons[name] = {
        ssim: similarity,
        changedPixels: differences.changed,
        maxChannelDelta: differences.largest,
      };
      expect(similarity, name).toBeGreaterThan(.995);
      expect(differences.largest, name).toBeLessThanOrEqual(2);
      const portPng = await png(port);
      await writeFile(join(output, name + ".png"), portPng);
      frames.push({ name, reference, port: portPng });
    }
    const coveragePercent = baseline / (width * height) * 100;
    expect(coveragePercent).toBeGreaterThan(8);

    const left = portFrames.get("pointer-left")!;
    const right = portFrames.get("pointer-right")!;
    const pointer = [points[0], points[2]].map(([x, y]) =>
      diff(left, right, 2, pixel => Math.hypot(pixel % width - x, Math.floor(pixel / width) - y) < 90).percent,
    );
    for (const local of pointer) expect(local).toBeGreaterThan(.5);

    // Reload to reset the observer and reference momentum for the hook captures.
    await page.reload();
    await page.waitForFunction(() => Boolean(window.captureHeroFrame));
    const dissolved = await capture(page, 2, .6);
    const hidden = await capture(page, 2, 0, 0);
    const revealed = await capture(page, 2, 0, .45);
    const dissolveDrop = 100 * (1 - visiblePixels(await rgba(dissolved)) / baseline);
    expect(dissolveDrop).toBeGreaterThan(25);
    const revealedPixels = visiblePixels(await rgba(revealed));
    expect(revealedPixels).toBeGreaterThan(0);
    expect(revealedPixels).toBeLessThan(baseline);
    const revealZeroTransparent = (await rgba(hidden)).every((value, index) => index % 4 !== 3 || value === 0);
    expect(revealZeroTransparent).toBe(true);
    await writeFile(join(output, "dissolve-060.png"), dissolved);
    await writeFile(join(output, "reveal-045.png"), revealed);
    await writeFile(join(output, "reveal-000.png"), hidden);
    await contactSheet(frames);
    const metrics = {
      coveragePercent,
      comparisons,
      liveAnimationPercent: liveAnimation.percent,
      pointerLeftRoiPercent: pointer[0],
      pointerRightRoiPercent: pointer[1],
      dissolveDropPercent: dissolveDrop,
      revealZeroTransparent,
    };
    await writeFile(join(output, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
    console.log(metrics);
  });

  test("ScrollTrigger scrubs the actual shader uniform and reduced motion holds it", async ({ page }) => {
    await mkdir(output, { recursive: true });
    await page.addInitScript(() => {
      const tracked = new WeakSet<WebGLUniformLocation>();
      const prototype = WebGL2RenderingContext.prototype;
      const getLocation = prototype.getUniformLocation;
      const upload = prototype.uniform1f;
      prototype.getUniformLocation = function (program, name) {
        const location = getLocation.call(this, program, name);
        if (location && name === "uDissolve") tracked.add(location);
        return location;
      };
      prototype.uniform1f = function (location, value) {
        if (location && tracked.has(location)) (this.canvas as HTMLCanvasElement).dataset.renderedDissolve = String(value);
        upload.call(this, location, value);
      };
    });
    await page.setViewportSize({ width: 800, height: 550 });
    await page.goto("/");
    const canvas = page.locator("canvas[data-hero-ready]");
    await page.waitForFunction(() => performance.getEntriesByName("calibration:released").length > 0, null, { timeout: 20_000 });
    await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20_000 });
    await expect(canvas).toHaveAttribute("data-rendered-dissolve", "0");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.evaluate(() => {
      const frame = document.getElementById("hero")!;
      const rect = frame.getBoundingClientRect();
      window.scrollTo(0, rect.top + rect.height * .45);
    });
    const value = async () => Number(await canvas.getAttribute("data-rendered-dissolve"));
    await expect.poll(value).toBeGreaterThan(.44);
    await expect.poll(value).toBeLessThan(.46);
    const scrubbedDissolve = await value();
    await page.screenshot({ path: join(output, "scroll-exit-045.png") });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(canvas).toHaveAttribute("data-rendered-dissolve", "0");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("[data-hud-frame]")).toHaveText(/0000$/);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const still = await page.screenshot();
    await page.waitForTimeout(600);
    const stillLater = await page.screenshot();
    const reducedMotionChangedPixels = diff(await rgb(still), await rgb(stillLater)).changed;
    expect(reducedMotionChangedPixels).toBe(0);
    await writeFile(join(output, "scroll-motion.json"), JSON.stringify({
      scrubbedDissolve, reducedMotionChangedPixels,
    }) + "\n");
  });

  test("the shared canvas occludes the last letters above the hero frame", async ({ page }) => {
    await mkdir(output, { recursive: true });
    await page.addInitScript(() => {
      const dissolve = new WeakSet<WebGLUniformLocation>();
      const prototype = WebGL2RenderingContext.prototype;
      const getLocation = prototype.getUniformLocation;
      const upload = prototype.uniform1f;
      prototype.getUniformLocation = function (program, name) {
        const location = getLocation.call(this, program, name);
        if (location && name === "uDissolve") dissolve.add(location);
        return location;
      };
      prototype.uniform1f = function (location, value) {
        const canvas = this.canvas as HTMLCanvasElement;
        if (location && dissolve.has(location) && canvas.hasAttribute("data-test-hide-portrait")) {
          value = 1;
          canvas.dataset.testPortraitHidden = "";
        }
        upload.call(this, location, value);
      };
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1, { timeout: 15_000 });
    await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 15_000 });
    const title = page.locator("#theme");
    await expect(title.locator(":scope > span")).toHaveCount(7);
    await expect(page.getByRole("link", { name: "Explore speakers" })).toHaveAttribute("href", "#speakers");
    await page.evaluate(() => document.fonts.ready);

    const withFigure = await page.screenshot({ path: join(output, "overlap-1440.png") });
    await expect(title).toHaveCSS("color", "rgba(0, 0, 0, 0)");
    const selected = await title.evaluate(heading => {
      const range = document.createRange();
      range.selectNodeContents(heading);
      return range.toString();
    });
    expect(selected).toBe("ANOMALY");
    const canvas = page.locator("[data-hero-canvas]");
    await canvas.evaluate(stage => {
      stage.setAttribute("data-test-hide-portrait", "");
      window.dispatchEvent(new Event("resize"));
    });
    await expect(canvas).toHaveAttribute("data-test-portrait-hidden", "");
    const titleOnly = await page.screenshot({ path: join(output, "overlap-title-only.png") });
    const a = await rgb(titleOnly);
    const b = await rgb(withFigure);
    const viewport = page.viewportSize()!;
    const overlaps = [];
    for (const letter of await title.locator(":scope > span").all()) {
      const rect = (await letter.boundingBox())!;
      let occluded = 0;
      for (let y = Math.ceil(rect.y); y < rect.y + rect.height; y++) {
        for (let x = Math.ceil(rect.x); x < rect.x + rect.width; x++) {
          const offset = (y * viewport.width + x) * 3;
          if (a[offset + 1] > 190 && b[offset + 1] < 173) occluded++;
        }
      }
      overlaps.push(occluded);
    }
    expect(overlaps.slice(0, 3)).toEqual([0, 0, 0]);
    expect(overlaps.slice(-3).filter(value => value > 100).length).toBeGreaterThanOrEqual(2);
    await writeFile(join(output, "overlap.json"), JSON.stringify({ occludedInkPixelsPerLetter: overlaps }) + "\n");
  });
});