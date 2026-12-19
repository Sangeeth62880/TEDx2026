import { siteCopy } from "../src/content/content";
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import flags from "./chromium.json";

const out = process.env.TEDX_LOADER_R2_DIR ?? "test-results/loader-r2";
type Frame = { bytes: Buffer; timestamp: number };
type Rect = { x: number; y: number; width: number; height: number };
type FlightPoint = { time: number; paintMs: number; coverage: number; redness: number };

test.use({ launchOptions: { args: flags, ignoreDefaultArgs: ["--disable-back-forward-cache"] } });
test.beforeEach(({}, info) => test.skip(info.project.name !== "1440", "CDP profiles run once at the desktop reference width."));

async function screencast(client: CDPSession, action: (frames: readonly Frame[]) => Promise<void>, format: "png" | "jpeg" = "png",
  size = { width: 720, height: 450 }) {
  const frames: Frame[] = [];
  const listener = ({ data, metadata, sessionId }: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
    void client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (metadata.timestamp !== undefined) frames.push({ bytes: Buffer.from(data, "base64"), timestamp: metadata.timestamp * 1000 });
  };
  client.on("Page.screencastFrame", listener);
  await client.send("Page.startScreencast", { format, quality: 90, maxWidth: size.width, maxHeight: size.height, everyNthFrame: 1 });
  try {
    await action(frames);
  } finally {
    await client.send("Page.stopScreencast");
    client.off("Page.screencastFrame", listener);
  }
  return frames;
}

async function saveOpening(frames: Frame[], label: string) {
  const folder = join(out, label);
  await mkdir(folder, { recursive: true });
  await Promise.all(frames.slice(0, 40).map((frame, i) => writeFile(join(folder, String(i).padStart(2, "0") + ".png"), frame.bytes)));
}

async function measure(page: Page) {
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 40_000 });
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
  return page.evaluate(() => {
    const mark = (name: string) => performance.getEntriesByName(name).at(-1)?.startTime ?? 0;
    const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as Rect;
    return {
      marker: (window as unknown as { flashMarker: [number, number, number] }).flashMarker,
      timeOrigin: performance.timeOrigin, paint: mark("first-contentful-paint"),
      visible: mark("calibration:visible"), nav: mark("calibration:nav-drop"), end: mark("calibration:released"),
      plane: rect("#hero-plane"), title: rect("#theme"), viewport: { width: innerWidth, height: innerHeight },
      probe: (window as unknown as { flashProbe: { pageBeforeHandoff: number; checked: number; initial?: Rect; persisted: boolean; releases: number; earlyHeroDraws: number; earlyFieldDraws: number; firstFieldDraw: number } }).flashProbe,
    };
  });
}

async function installProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { pageBeforeHandoff: 0, checked: 0, initial: undefined as Rect | undefined, persisted: false, releases: 0, earlyHeroDraws: 0, earlyFieldDraws: 0, firstFieldDraw: 0 };
    const marker: [number, number, number] = [5, 110 + Math.floor(Math.random() * 120), 30 + Math.floor(Math.random() * 180)];
    Object.assign(window, { flashProbe: probe, flashMarker: marker });
    // CDP can deliver the previous document's last surface after a reload
    // commits. Stamp each document before paint to identify its own frames.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`html::after{content:"";position:fixed;inset:0 auto auto 0;width:16px;height:16px;background:rgb(${marker.join(",")});z-index:2147483647;pointer-events:none}`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

    const gl = WebGL2RenderingContext.prototype;
    const bind = gl.bindFramebuffer;
    const locate = gl.getUniformLocation;
    const uniform = gl.uniform1f;
    const draw = gl.drawArrays;
    const drawField = gl.drawArraysInstanced;
    const screen = new WeakMap<WebGL2RenderingContext, boolean>();
    const reveal = new WeakMap<WebGL2RenderingContext, number>();
    const locations = new WeakSet<WebGLUniformLocation>();
    gl.bindFramebuffer = function (target, buffer) {
      if (target !== this.READ_FRAMEBUFFER) screen.set(this, buffer === null);
      bind.call(this, target, buffer);
    };
    gl.getUniformLocation = function (program, name) {
      const location = locate.call(this, program, name);
      if (name === "uFade" && location) locations.add(location);
      return location;
    };
    gl.uniform1f = function (location, value) {
      if (location && locations.has(location)) reveal.set(this, value);
      uniform.call(this, location, value);
    };
    gl.drawArrays = function (mode, first, count) {
      if (mode !== this.POINTS && screen.get(this) && (reveal.get(this) ?? 0) > 0) {
        const start = performance.getEntriesByName("calibration:visible").at(-1)?.startTime;
        if (start !== undefined && performance.now() - start < 4600) probe.earlyHeroDraws++;
      }
      draw.call(this, mode, first, count);
    };
    gl.drawArraysInstanced = function (mode, first, count, instances) {
      if (screen.get(this) && this.canvas instanceof HTMLCanvasElement && this.canvas.hasAttribute("data-hero-canvas")) {
        const nav = performance.getEntriesByName("calibration:nav-drop").at(-1)?.startTime;
        if (nav === undefined) probe.earlyFieldDraws++;
        probe.firstFieldDraw ||= performance.now();
      }
      drawField.call(this, mode, first, count, instances);
    };
    addEventListener("pageshow", event => { probe.persisted = event.persisted; });
    let stopped = false;
    const rootObserver = new MutationObserver(() => {
      const value = document.documentElement.classList.contains("lenis-stopped");
      if (stopped && !value) probe.releases++;
      stopped = value;
    });
    rootObserver.observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });

    function frame() {
      const plane = document.querySelector("#hero-plane");
      if (plane && !probe.initial) probe.initial = plane.getBoundingClientRect().toJSON();
      if (location.pathname === "/" && !probe.persisted && !performance.getEntriesByName("calibration:nav-drop").length) {
        probe.checked++;
        for (const element of document.querySelectorAll("main, header, [data-hud]")) {
          const style = getComputedStyle(element);
          if (style.visibility === "visible" && Number(style.opacity) > 0) probe.pageBeforeHandoff++;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

async function documentFrames(frames: Frame[], marker: [number, number, number]) {
  const matches = [];
  for (const frame of frames) {
    const pixel = await sharp(frame.bytes).extract({ left: 3, top: 3, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    if (marker.every((value, i) => Math.abs(value - pixel[i]) <= 2)) matches.push(frame);
  }
  return matches;
}

async function flashPixels(frames: Frame[], m: Awaited<ReturnType<typeof measure>>) {
  let redBeforeDust = 0, titleWhites = 0;
  for (const frame of frames) {
    const t = frame.timestamp - m.timeOrigin - m.visible;
    const { data, info } = await sharp(frame.bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const scale = info.width / m.viewport.width;
    for (let y = 1; y < info.height - 1; y++) for (let x = 1; x < info.width - 1; x++) {
      const i = (y * info.width + x) * 3;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      // From 0.6 s on, the shared canvas legitimately paints red dust.
      // The GL probe separately checks that the shader never paints early.
      if (t < 580 && r > 60 && r > 1.7 * Math.max(g, b)) redBeforeDust++;
      // The left side of the headline lies outside the live plane. Require a
      // filled 3×3 block to exclude intended thin particle points in flight.
      if (x / scale < m.plane.x && x / scale >= m.title.x &&
        y / scale >= m.title.y && y / scale < m.title.y + m.title.height &&
        Math.min(r, g, b) > 190) {
        const bright = (offset: number) => Math.min(data[offset], data[offset + 1], data[offset + 2]) > 190;
        if ([-1, 0, 1].every(dy => [-1, 0, 1].every(dx => bright(i + (dy * info.width + dx) * 3)))) titleWhites++;
      }
    }
  }
  return { redBeforeDust, titleWhites };
}

test("paint-by-paint startup profiles and real timing", async ({ page }) => {
  test.skip(process.env.TEDX_LOADER_PROFILES !== "1", "Run the CPU and network profiles in an isolated Chromium worker.");
  test.setTimeout(210_000);
  await mkdir(out, { recursive: true });
  await installProbe(page);
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.clearBrowserCache");
  const open = async (path = "/") => { await page.goto(path, { waitUntil: "domcontentloaded" }); };
  const reload = async () => { await page.reload({ waitUntil: "domcontentloaded" }); };
  const profiles = [
    { name: "cold", action: () => open() },
    { name: "warm", action: () => open("/?audit=warm") },
    { name: "reload", action: reload },
    { name: "hard-reload", action: async () => { await client.send("Network.setCacheDisabled", { cacheDisabled: true }); await reload(); } },
    { name: "cpu-4x", action: async () => {
      await client.send("Network.setCacheDisabled", { cacheDisabled: false });
      await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await open("/?audit=cpu");
    } },
    { name: "slow-4g", action: async () => {
      await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await client.send("Network.clearBrowserCache");
      await client.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
      });
      await open("/?audit=network");
    } },
  ];

  const results = [];
  for (const { name, action } of profiles) {
    let measurements: Awaited<ReturnType<typeof measure>> | undefined;
    const frames = await screencast(client, async () => { await action(); measurements = await measure(page); },
      "png", { width: 576, height: 360 });
    const m = measurements!;
    const real = await documentFrames(frames, m.marker);
    const protectedFrames = real.filter(frame => frame.timestamp < m.timeOrigin + m.nav);
    await saveOpening(real, name);
    const pixels = await flashPixels(protectedFrames, m);
    const delta = { x: m.plane.x - m.probe.initial!.x, y: m.plane.y - m.probe.initial!.y };
    results.push({
      name, bootToNav: m.nav - m.paint, wait: m.visible - m.paint,
      visibleToNav: m.nav - m.visible, visibleToRelease: m.end - m.visible,
      frames: real.length, protectedFrames: protectedFrames.length, checked: m.probe.checked,
      pageBeforeHandoff: m.probe.pageBeforeHandoff, earlyHeroDraws: m.probe.earlyHeroDraws, releases: m.probe.releases, delta, ...pixels,
    });
  }
  await writeFile(join(out, "profiles.json"), JSON.stringify(results, null, 2));
  for (const row of results) {
    expect(row.protectedFrames, row.name).toBeGreaterThanOrEqual(40);
    expect(Math.abs(row.visibleToNav - 5910), row.name).toBeLessThanOrEqual(150);
    expect(Math.abs(row.visibleToRelease - 6110), row.name).toBeLessThanOrEqual(150);
    expect(row.pageBeforeHandoff, row.name).toBe(0);
    expect(row.redBeforeDust, row.name).toBe(0);
    expect(row.earlyHeroDraws, row.name).toBe(0);
    expect(row.titleWhites, row.name).toBe(0);
    expect(row.releases, row.name).toBe(1);
    expect(Math.hypot(row.delta.x, row.delta.y), row.name).toBeLessThanOrEqual(2);
  }
});

test("Attention Field draws only after the nav drop", async ({ page }) => {
  await mkdir(out, { recursive: true });
  await installProbe(page);
  const cdp = await page.context().newCDPSession(page);
  let recorded: Awaited<ReturnType<typeof measure>> | undefined;
  const frames = await screencast(cdp, async captured => {
    await page.goto("/?bg=field&quality=mid");
    await expect(page.locator("canvas[data-attention-field]")).toHaveCount(1, { timeout: 20_000 });
    recorded = await measure(page);
    await expect.poll(() => captured.at(-1)?.timestamp ?? 0).toBeGreaterThanOrEqual(
      recorded.timeOrigin + recorded.probe.firstFieldDraw,
    );
  });
  const m = recorded!;
  const ownFrames = await documentFrames(frames, m.marker);
  const protectedFrames = ownFrames.filter(frame => frame.timestamp < m.timeOrigin + m.nav);
  expect(protectedFrames.length).toBeGreaterThan(0);
  expect(m.probe.earlyFieldDraws).toBe(0);
  expect(m.probe.firstFieldDraw).toBeGreaterThanOrEqual(m.nav);
  const flash = await flashPixels(protectedFrames, m);
  expect(flash.redBeforeDust + flash.titleWhites).toBe(0);
  await writeFile(join(out, "attention-field-handoff.json"), JSON.stringify({
    frames: ownFrames.length, protectedFrames: protectedFrames.length,
    firstDrawAfterNavMs: m.probe.firstFieldDraw - m.nav, earlyFieldDraws: m.probe.earlyFieldDraws, ...flash,
  }, null, 2));
});

test("client navigation never replays and real history restores safely", async ({ page }) => {
  test.setTimeout(45_000);
  await installProbe(page);
  const client = await page.context().newCDPSession(page);
  const cacheMisses: unknown[] = [];
  await client.send("Page.enable");
  client.on("Page.backForwardCacheNotUsed", event => cacheMisses.push(event.notRestoredExplanations));
  await page.goto("/?audit=history");
  await measure(page);
  await page.goto("/merch");
  const frames = await screencast(client, async () => {
    await page.goBack({ waitUntil: "commit" });
    await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator("#hero")).toBeVisible();
    await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
    await page.mouse.move(80, 100, { steps: 45 });
  });
  const history = await measure(page);
  const currentFrames = await documentFrames(frames, history.marker);
  await saveOpening(currentFrames, "history");
  const protectedFrames = currentFrames.filter(frame => frame.timestamp < history.timeOrigin + history.nav);
  const pixels = await flashPixels(protectedFrames, history);
  const metrics = { persisted: history.probe.persisted, frames: currentFrames.length,
    pageBeforeHandoff: history.probe.pageBeforeHandoff, cacheMisses, ...pixels };
  await writeFile(join(out, "history.json"), JSON.stringify(metrics, null, 2));
  expect(metrics.pageBeforeHandoff).toBe(0);
  expect(metrics.redBeforeDust).toBe(0);
  expect(metrics.titleWhites).toBe(0);

  const previousDocument = await page.evaluate(() => performance.timeOrigin);
  await page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.merch, exact: true }).click();
  await expect(page).toHaveURL(/\/merch$/);
  await expect(page.locator("[data-hero-canvas]")).toBeHidden();
  await expect(page.locator("html")).not.toHaveAttribute("data-route-changing", "");
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(/\/\?audit=history$/);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(previousDocument);
  await expect(page.locator(".calibration")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-loading", "1");
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);

  // Also exercise the persisted event while calibration is still active,
  // even on a Chromium build that evicts the real history entry.
  await page.goto("/?loader=hold");
  await expect(page.locator("html")).toHaveAttribute("data-calibration-running", "1");
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(page.locator(".calibration")).toHaveCount(0);
  await expect(page.locator("#hero")).toBeVisible();
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
});

// Eight-pixel luminance windows avoid inflating similarity with the black viewport outside the plane.
function ssim(a: Uint8Array, b: Uint8Array, width: number, height: number) {
  let score = 0, windows = 0;
  const luma = (value: Uint8Array, i: number) => (.2126 * value[i] + .7152 * value[i + 1] + .0722 * value[i + 2]) / 255;
  for (let y = 0; y + 8 <= height; y += 8) for (let x = 0; x + 8 <= width; x += 8) {
    let ax = 0, bx = 0, aa = 0, bb = 0, ab = 0;
    for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) {
      const i = ((y + dy) * width + x + dx) * 3;
      const p = luma(a, i), q = luma(b, i);
      ax += p; bx += q; aa += p * p; bb += q * q; ab += p * q;
    }
    ax /= 64; bx /= 64;
    aa = aa / 64 - ax * ax; bb = bb / 64 - bx * bx; ab = ab / 64 - ax * bx;
    score += (2 * ax * bx + .0001) * (2 * ab + .0009) / ((ax * ax + bx * bx + .0001) * (aa + bb + .0009));
    windows++;
  }
  return score / windows;
}

function imageOffset(frame: Buffer, reference: Buffer, mask: Buffer, width: number, height: number, scale: number) {
  let best = { x: 0, y: 0, error: Infinity };
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    let error = 0, count = 0;
    for (let y = 4; y < height - 4; y++) for (let x = 4; x < width - 4; x++) {
      const pixel = y * width + x;
      if (mask[pixel * 4 + 3] < 80) continue;
      const shifted = ((y + dy) * width + x + dx) * 3;
      for (let c = 0; c < 3; c++) error += Math.abs(reference[pixel * 3 + c] - frame[shifted + c]);
      count++;
    }
    if (error / count < best.error) best = { x: dx / scale, y: dy / scale, error: error / count };
  }
  return { x: best.x, y: best.y };
}

test("screencast flight coverage, colour and alignment", async ({ page }) => {
  test.setTimeout(45_000);
  await mkdir(out, { recursive: true });
  await installProbe(page);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const read = gl.readPixels;
    gl.readPixels = function (this: WebGL2RenderingContext, ...args: Parameters<WebGL2RenderingContext["readPixels"]>) {
      Reflect.apply(read, this, args);
      const [, , width, height, , , pixels] = args;
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.dataset.heroReady && pixels instanceof Uint8Array &&
        width > 200 && height > 200 && !this.isContextLost()) {
        Object.assign(window, { flightReference: { width, height, pixels } });
      }
    } as WebGL2RenderingContext["readPixels"];
  });
  const client = await page.context().newCDPSession(page);
  let measured: Awaited<ReturnType<typeof measure>> | undefined;
  const frames = await screencast(client, async captured => {
    await page.goto("/?quality=high");
    measured = await measure(page);
    await page.waitForFunction(() => performance.now() -
      performance.getEntriesByName("calibration:visible")[0].startTime >= 7850);
    // Nudge only the test stamp to request a final compositor frame after
    // the live art settles. The plane and page are left untouched.
    await page.evaluate(async () => {
      document.adoptedStyleSheets.at(-1)!.insertRule("html::after{transform:translateX(2px)}");
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    });
    // RAF settles before CDP delivers the final screenshot under load.
    await expect.poll(() => captured.at(-1)?.timestamp ?? 0).toBeGreaterThanOrEqual(
      measured!.timeOrigin + measured!.visible + 7700,
    );
  }, "jpeg");
  const m = measured!;
  const offset = m.timeOrigin + m.visible;
  const observed = frames.map(frame => ({ ...frame, time: frame.timestamp - offset })).filter(frame => frame.time >= 3900);
  const image = await sharp(observed[0].bytes).metadata();
  const scale = image.width! / m.viewport.width;
  const x = Math.round(m.plane.x * scale), y = Math.round(m.plane.y * scale);
  const width = Math.min(Math.round(m.plane.width * scale), image.width! - x);
  const height = Math.min(Math.round(m.plane.height * scale), image.height! - y);
  const figure = await page.evaluate(() => {
    const capture = (window as unknown as { flightReference: { width: number; height: number; pixels: Uint8Array } }).flightReference;
    let bytes = "";
    for (let i = 0; i < capture.pixels.length; i += 16384) bytes += String.fromCharCode(...capture.pixels.subarray(i, i + 16384));
    return { width: capture.width, height: capture.height, bytes: btoa(bytes) };
  });
  const look = await sharp(Buffer.from(figure.bytes, "base64"), { raw: { width: figure.width, height: figure.height, channels: 4 } })
    .flip().resize(width, height, { fit: "fill" }).raw().toBuffer();
  const reference = await sharp(look, { raw: { width, height, channels: 4 } }).removeAlpha().raw().toBuffer();
  const nearest = (at: number) => {
    const candidates = at >= 6110 ? observed.filter(frame => frame.time >= 6110) : observed;
    return candidates.reduce((a, b) => Math.abs(b.time - at) < Math.abs(a.time - at) ? b : a);
  };
  const crop = (frame: Frame) => sharp(frame.bytes).extract({ left: x, top: y, width, height }).removeAlpha().raw().toBuffer();
  const curve: FlightPoint[] = [];
  let mask = 0, baseRed = 0;
  for (let i = 0; i < look.length; i += 4) if (look[i + 3] > 35 && Math.max(look[i], look[i + 1], look[i + 2]) > 20) {
    mask++;
    baseRed += Math.max(0, look[i] - Math.max(look[i + 1], look[i + 2]));
  }
  for (let time = 4000; time <= 7800; time += 100) {
    const sampled = nearest(time);
    const frame = await crop(sampled);
    let occupied = 0, red = 0;
    for (let i = 0; i < width * height; i++) {
      if (look[4 * i + 3] < 35 || Math.max(look[4 * i], look[4 * i + 1], look[4 * i + 2]) <= 20) continue;
      const [r, g, b] = [frame[3 * i], frame[3 * i + 1], frame[3 * i + 2]];
      if (Math.max(r, g, b) > 35) occupied++;
      red += Math.max(0, r - Math.max(g, b));
    }
    curve.push({ time, paintMs: sampled.time, coverage: occupied / mask, redness: red / baseRed });
  }
  let plateau = 0, longest = 0;
  for (const item of curve) {
    plateau = item.coverage > .8 && item.redness < .15 ? plateau + 100 : 0;
    longest = Math.max(longest, plateau);
  }
  const lastProtectedFrame = observed.findLast(frame => frame.time < 5910)!;
  const preHandoff = await crop(lastProtectedFrame);
  // The face's glitch streaks run live from the first faded row, so they have left the still reference by now.
  // Compare what holds still: the hair (which also sets the alignment), and the neck and shoulders.
  const hair = Math.floor(height * .35), neck = Math.floor(height * .6);
  const steady = (image: Buffer) => Buffer.concat([image.subarray(0, hair * width * 3), image.subarray(neck * width * 3)]);
  const similarity = ssim(steady(preHandoff), steady(reference), width, hair + height - neck);
  const alignment = imageOffset(preHandoff.subarray(0, hair * width * 3), reference.subarray(0, hair * width * 3), look.subarray(0, hair * width * 4), width, hair, scale);
  const delta = { x: m.plane.x - m.probe.initial!.x, y: m.plane.y - m.probe.initial!.y };
  await writeFile(join(out, "flight.json"), JSON.stringify({ curve, plateauMs: longest, preHandoffSSIM: similarity, preHandoffPaintMs: lastProtectedFrame.time, alignment, delta, lastPaintMs: observed.at(-1)?.time }, null, 2));
  const cellWidth = 236, cellHeight = 148;
  const times = [4000, 4200, 4400, 4550, 4700, 4850, 5000, 5200, 5400, 5700, 6000, 7700];
  const cells = await Promise.all(times.map(async (time, i) => ({
    input: await sharp(nearest(time).bytes).resize(cellWidth, cellHeight).png().toBuffer(),
    left: i % 4 * cellWidth, top: Math.floor(i / 4) * (cellHeight + 20),
  })));
  const labels = times.map((time, i) => `<text x="${i % 4 * cellWidth + 6}" y="${Math.floor(i / 4) * (cellHeight + 20) + cellHeight + 15}">${(time / 1000).toFixed(2)}s</text>`).join("");
  await sharp({ create: { width: 4 * cellWidth, height: 3 * (cellHeight + 20), channels: 3, background: "#0e0d0f" } })
    .composite([...cells, { input: Buffer.from(`<svg width="${4 * cellWidth}" height="${3 * (cellHeight + 20)}"><g fill="white" font-family="monospace" font-size="12">${labels}</g></svg>`), left: 0, top: 0 }])
    .png().toFile(join(out, "contact-sheet.png"));
  const line = (key: "coverage" | "redness") => curve.map(p => `${60 + (p.time - 4000) / 7.3},${240 - 155 * Math.min(1.2, p[key])}`).join(" ");
  const ticks = [4000, 4700, 5400, 6100, 6800, 7500].map(t => `<text x="${50 + (t - 4000) / 7.3}" y="264">${t / 1000}s</text>`).join("");
  await writeFile(join(out, "flight.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="630" height="288" viewBox="0 0 630 288">
  <rect width="630" height="288" fill="#0e0d0f"/><g fill="#edede7" font-family="monospace" font-size="12">${ticks}
  <text x="58" y="32">Silhouette coverage</text><text x="249" y="32" fill="#f45b58">Redness relative to settled hero</text>
  <text x="21" y="243">0</text><text x="21" y="88">1</text></g>
  <path d="M60 85V240H580 M60 85H580" fill="none" stroke="#383638"/>
  <polyline points="${line("coverage")}" fill="none" stroke="#edede7" stroke-width="2"/>
  <polyline points="${line("redness")}" fill="none" stroke="#f45b58" stroke-width="2"/></svg>`);
  expect(observed.at(-1)!.time).toBeGreaterThanOrEqual(7700);
  expect(longest).toBeLessThanOrEqual(300);
  expect(similarity).toBeGreaterThan(.85);
  expect(Math.hypot(alignment.x, alignment.y)).toBeLessThanOrEqual(2);
  expect(Math.hypot(delta.x, delta.y)).toBeLessThanOrEqual(2);
});
