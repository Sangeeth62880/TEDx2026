import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { siteCopy } from "../src/content/content";
import { enterExperience } from "./intro";

const output = process.env.TEDX_TICKET_DIR ?? "test-results/tickets";
const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";
const booking = siteCopy.booking;
const root = (page: Page) => page.locator("html");
const ready = (page: Page) => expect(root(page)).not.toHaveAttribute("data-route-changing", "");
const ticketTitle = (page: Page) => page.getByRole("heading", { name: booking.title, exact: true });
const ticketBar = (page: Page) => page.locator("[data-booking-status]");
const desktop = (name: string) => name !== "390";

async function enterHome(page: Page) {
  await page.goto("/?perf");
  await enterExperience(page);
}

test("Ticket gateways use lock-on, then release scroll and keyboard focus", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "One desktop and one mobile viewport.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await enterHome(page);
  const gateway = page.locator("#footer nav a[href='/tickets']");
  await expect(gateway).toHaveAttribute("href", "/tickets");
  await expect(page.locator("#footer [data-footer-ticket-status]")).toHaveCount(0);
  await expect(page.locator("#journey a[href='/tickets']")).toHaveCount(0);
  await gateway.scrollIntoViewIfNeeded();
  const bounds = (await gateway.boundingBox())!;
  const x = Math.round(bounds.x + bounds.width * .24), y = Math.round(bounds.y + bounds.height * .45);
  await page.mouse.click(x, y);
  await expect(root(page)).toHaveAttribute("data-ticket-lock", "arrive");
  const left = await page.evaluate(() => scrollY);
  await gateway.dispatchEvent("click", { bubbles: true, button: 0, clientX: x + 70, clientY: y });
  await expect(root(page)).toHaveAttribute("data-lock-origin", `${x},${y}`);
  await expect(ticketTitle(page)).toBeVisible({ timeout: 15000 });
  await ready(page);
  await expect(page.locator("#tickets")).toBeFocused();
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page).toHaveTitle(booking.metadata);
  await expect(page.locator(".calibration, [data-hero-painted], #footer [data-footer-ticket-status]")).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollBy(0, 290));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await page.evaluate(() => history.back());
  await expect(page.locator("#hero")).toBeVisible();
  await ready(page);
  // Back returns to the place the visitor left.
  expect(Math.abs(await page.evaluate(() => scrollY) - left)).toBeLessThanOrEqual(1);
  await page.evaluate(() => history.forward());
  await expect(ticketTitle(page)).toBeVisible({ timeout: 15000 });
  await ready(page);
  expect(errors).toEqual([]);
});

test("Direct ticket intro holds every paint until its reveal across cold, warm and reload @shots", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "One desktop and one mobile viewport.");
  test.setTimeout(90000);
  const directory = join(output, info.project.name, "direct");
  await mkdir(directory, { recursive: true });
  await page.goto("about:blank");
  const cdp = await page.context().newCDPSession(page);
  const frames: { data: string; stamp: number }[] = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    if (metadata.timestamp) frames.push({ data, stamp: metadata.timestamp * 1000 });
    void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const results = [];
  for (const load of ["cold", "warm", "reload"]) {
    if (load === "warm") await page.goto("about:blank");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: load === "cold" });
    frames.length = 0;
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 77, everyNthFrame: 1 });
    if (load === "reload") await page.reload({ waitUntil: "domcontentloaded" });
    else await page.goto("/tickets", { waitUntil: "domcontentloaded" });
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName("tickets:interactive").length), { timeout: 15000 }).toBe(1);
    const times = await page.evaluate(() => ({
      boot: performance.timeOrigin + performance.getEntriesByName("tickets:document")[0].startTime,
      interactive: performance.timeOrigin + performance.getEntriesByName("tickets:interactive")[0].startTime,
      firstPaint: performance.timeOrigin + (performance.getEntriesByName("first-paint")[0]?.startTime ?? 0),
    }));
    await cdp.send("Page.stopScreencast");
    // During lock-on the only bright pixels occupy the one-pixel corner brackets.
    let checked = 0;
    for (const [index, frame] of frames.entries()) {
      if (frame.stamp < times.boot || frame.stamp >= times.boot + 670) continue;
      const encoded = Buffer.from(frame.data, "base64");
      const image = await sharp(encoded).resize(195).raw().toBuffer();
      let bright = 0;
      for (let offset = 0; offset < image.length; offset += 3) if (image[offset] > 78) bright++;
      expect(bright, `${load} frame ${index} @ ${frame.stamp - times.boot}ms`).toBeLessThan(120);
      await writeFile(join(directory, `${load}-${String(index).padStart(3, "0")}.jpg`), encoded);
      checked++;
    }
    results.push({ load, frames: frames.length, checked, paintToInteractive: Math.round(times.interactive - times.firstPaint),
      received: frames.map(frame => Math.round(frame.stamp - times.boot)) });
    await writeFile(join(directory, "timings.json"), JSON.stringify(results, null, 2));
  }
  expect(Math.max(...results.map(item => item.paintToInteractive)) - Math.min(...results.map(item => item.paintToInteractive))).toBeLessThanOrEqual(150);
  expect(results.map(run => run.checked)).not.toContain(0);
});

test("Ticket layout, observer fields and reduced-motion fallback", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "One desktop and one mobile viewport.");
  const shot = (name: string) => page.screenshot({ path: join(output, info.project.name, name + ".jpg") });
  await page.goto("/tickets");
  await expect(root(page)).not.toHaveAttribute("data-ticket-boot", "");
  await expect(page.locator("[data-portrait-level]")).toHaveAttribute("data-portrait-level", "1");
  await expect(ticketBar(page)).toHaveAttribute("data-booking-status", "soon");
  await expect(page.getByRole("link", { name: booking.notify })).toHaveAttribute("href", /subject=ANOMALY%20tickets/);
  await expect(page.getByText(booking.tiers, { exact: true })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("TODO");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot("rest");
  const name = page.locator("[data-pass-field]").first();
  await name.scrollIntoViewIfNeeded();
  if (desktop(info.project.name)) await name.hover();
  else await name.tap();
  await expect(name).toHaveAttribute("data-resolved", "");
  await expect(name).toContainText(new RegExp(booking.you, "i"));
  await shot("observed");
  if (desktop(info.project.name)) await page.mouse.move(0, 0);
  await expect(name).not.toHaveAttribute("data-resolved", "");
  const pending = ticketBar(page).getByRole("button", { name: booking.soon });
  await pending.focus();
  await expect(pending).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tickets$/);
  await shot("soon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(root(page)).not.toHaveAttribute("data-ticket-boot", "");
  await expect(page.locator("[data-portrait-level='1']")).toHaveCount(1);
  await expect(page.locator("[data-cursor-dust]")).toHaveCount(0);
});

test("Dev-only status and tier fixtures show each designed state and validate the outbound link", async ({ page, context }, info) => {
  test.skip(production || info.project.name === "1920", "Preview fixtures are development-only.");
  test.setTimeout(150000);
  await context.route("https://example.invalid/", route => route.fulfill({ body: "Ticket fixture handoff" }));
  for (const status of ["soon", "open", "soldout"]) for (const fixture of [false, true]) {
    await page.goto(`/tickets?status=${status}${fixture ? "&tiers=fixture" : ""}`);
    await expect(root(page)).not.toHaveAttribute("data-ticket-boot", "");
    await expect(ticketBar(page)).toHaveAttribute("data-booking-status", status);
    await expect(page.locator("[data-portrait-level]")).toHaveAttribute("data-portrait-level", "1");
    await expect(page.getByRole("radiogroup", { name: booking.tiers })).toHaveCount(fixture ? 1 : 0);
    if (fixture) {
      const tier = page.getByRole("radio", { name: /test tier b/i });
      await tier.focus();
      await expect(tier).toBeFocused();
      await page.keyboard.press("Space");
      await expect(tier).toBeChecked();
      const access = page.locator("[data-pass-field]").nth(1);
      await expect(access).toContainText(/Test tier B/i);
    }
    if (status === "open") {
      const reserve = page.getByRole("link", { name: siteCopy.reserve });
      await expect(reserve).toHaveAttribute("rel", "noopener noreferrer");
      await reserve.focus();
      const popupPromise = page.waitForEvent("popup");
      await page.keyboard.press("Enter");
      const popup = await popupPromise;
      await expect(page.getByRole("status").filter({ hasText: booking.valid })).toBeAttached();
      await popup.waitForURL("https://example.invalid/");
      expect(await popup.evaluate(() => ({ opener: window.opener, referrer: document.referrer }))).toEqual({ opener: null, referrer: "" });
      await popup.close();
    } else if (status === "soldout") {
      await expect(ticketBar(page).getByRole("button")).toBeDisabled();
      await expect(ticketBar(page).locator("[data-struck-arrow]").first()).toBeVisible();
    } else {
      await expect(ticketBar(page).getByRole("button")).toHaveAttribute("aria-disabled", "true");
    }
    await ticketBar(page).scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(output, info.project.name, `preview-${status}${fixture ? "-tiers" : ""}.jpg`) });
  }
});

test("Five round trips return ScrollTrigger, Lenis, canvas and WebGL counts to baseline", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Desktop Chromium resource audit.");
  test.setTimeout(100000);
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const resources: Record<string, number> = {};
    type Timing = { start: number; end: number };
    const tasks: Timing[] = [];
    const transitions: Timing[] = [];
    let start: number | undefined;
    Object.assign(window, { ticketAudit: { resources, tasks, transitions } });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) tasks.push({ start: entry.startTime, end: entry.startTime + entry.duration });
      }
    }).observe({ type: "longtask", buffered: true });
    new MutationObserver(() => {
      if (document.documentElement.hasAttribute("data-ticket-lock")) {
        start ??= performance.now();
      } else if (start !== undefined) {
        transitions.push({ start, end: performance.now() });
        start = undefined;
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-ticket-lock"] });
    for (const type of ["Texture", "Buffer", "VertexArray", "Framebuffer", "Program"]) {
      const live = new WeakSet<object>();
      const create = prototype["create" + type], remove = prototype["delete" + type];
      resources[type] = 0;
      const shared = (gl: WebGL2RenderingContext) => gl.canvas instanceof HTMLCanvasElement && gl.canvas.hasAttribute("data-hero-canvas");
      prototype["create" + type] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
        const item = create.apply(this, args) as object | null;
        if (item && shared(this)) { live.add(item); resources[type]++; }
        return item;
      };
      prototype["delete" + type] = function (this: WebGL2RenderingContext, item: unknown) {
        if (item && live.delete(item as object)) resources[type]--;
        return remove.call(this, item);
      };
    }
  });
  await enterHome(page);
  const mark = () => page.evaluate(() => {
    let triggers = -1, lenis = -1;
    dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: (value: unknown[]) => { triggers = value.length; } }));
    dispatchEvent(new CustomEvent("perf:lenis", { detail: (value: number) => { lenis = value; } }));
    type Timing = { start: number; end: number };
    const { resources, tasks, transitions } = (window as unknown as {
      ticketAudit: { resources: Record<string, number>; tasks: Timing[]; transitions: Timing[] };
    }).ticketAudit;
    const duringTransition = (entry: Timing) => transitions.some(({ start, end }) => entry.start < end && entry.end > start);
    const longTasks = tasks.filter(duringTransition).map(item => ({
      start: Math.round(item.start), duration: Math.round(item.end - item.start),
    }));
    return { triggers, lenis, canvases: document.querySelectorAll("canvas").length, resources, longTasks };

  });
  const samples = [];
  const originalCanvas = await page.locator("canvas[data-hero-canvas]").elementHandle();
  for (let loop = 0; loop < 5; loop++) {
    await page.locator("[data-site-header] a[href='/tickets']").first().click();
    await expect(ticketTitle(page)).toBeVisible({ timeout: 15000 });
    await ready(page);
    await expect(page.locator("[data-ticket-field][data-attention-field]")).toHaveCount(1);
    const tickets = await mark();
    await page.evaluate(() => history.back());
    await expect(page.locator("[data-hero-painted]")).toHaveCount(1, { timeout: 18000 });
    await ready(page);
    const home = await mark();
    samples.push({ tickets, home });
  }
  const directory = join(output, info.project.name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "resources.json"), JSON.stringify(samples, null, 2));
  const slowFrames = await page.evaluate(() => {
    type ScriptTiming = { duration: number; invoker: string; sourceFunctionName: string; sourceURL: string; forcedStyleAndLayoutDuration: number };
    return performance.getEntriesByType("long-animation-frame").map(item => {
      const frame = item as PerformanceEntry & { scripts: ScriptTiming[] };
      return { start: Math.round(frame.startTime), duration: Math.round(frame.duration),
        scripts: frame.scripts.map(script => ({ duration: Math.round(script.duration), invoker: script.invoker,
          function: script.sourceFunctionName, source: script.sourceURL, layout: script.forcedStyleAndLayoutDuration })) };
    });
  });
  await writeFile(join(directory, "slow-frames.json"), JSON.stringify(slowFrames, null, 2));
  const { longTasks, ...baseline } = samples[0].home;
  const { longTasks: ticketTasks, ...ticketBaseline } = samples[0].tickets;
  for (const { tickets, home } of samples) {
    const { longTasks: _, ...homeCounts } = home;
    const { longTasks: __, ...ticketCounts } = tickets;
    expect(homeCounts).toEqual(baseline);
    expect(ticketCounts).toEqual(ticketBaseline);
  }
  expect(baseline.lenis).toBe(1);
  expect(ticketBaseline.lenis).toBe(1);
  expect(await originalCanvas!.evaluate(node => node.isConnected)).toBe(true);
  expect(samples.at(-1)?.home.longTasks).toEqual([]);
});

test("Capture the pointer and keyboard lock-on sequences and history return @shots", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "One desktop and one mobile viewport.");
  test.setTimeout(120000);
  const directory = join(output, info.project.name, "transition");
  await mkdir(directory, { recursive: true });
  await enterHome(page);
  await page.addStyleTag({ content: "[data-perf-overlay] { display: none !important }" });
  await page.clock.install();
  const gateway = page.locator("#footer nav a[href='/tickets']");
  await gateway.scrollIntoViewIfNeeded();
  const point = (await gateway.boundingBox())!;
  const timings: Record<string, (string | null)[]> = {};
  const capture = async (name: string) => {
    timings[name] = [];
    let last = 0;
    for (const time of [0, 100, 200, 300, 400, 500, 600, 700, 900, 1100, 1300, 1500]) {
      if (time > last) await page.clock.runFor(time - last);
      const actual = await root(page).getAttribute("data-lock-elapsed");
      timings[name].push(actual);
      await page.screenshot({ path: join(directory, `${name}-${String(time).padStart(4, "0")}.jpg`) });
      last = time;
    }
    await page.clock.runFor(300);
    await ready(page);
  };

  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.mouse.click(point.x + point.width * .34, point.y + point.height * .42);
  await capture("click");
  await expect(ticketTitle(page)).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => history.back());
  await capture("back");
  await expect(page.locator("#hero")).toBeVisible();

  if (!desktop(info.project.name)) {
    await page.getByRole("button", { name: siteCopy.navigation.menu, exact: true }).click();
  }
  // Back restored the footer, where the header is retracted.
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.clock.runFor(500);
  const nav = page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.tickets, exact: true });
  await expect.poll(async () => (await nav.boundingBox())!.y).toBeGreaterThan(0);
  await nav.focus();
  const box = (await nav.boundingBox())!;
  await page.keyboard.press("Enter");
  const origin = (await root(page).getAttribute("data-lock-origin"))?.split(",").map(Number);
  expect(origin?.[0]).toBeCloseTo(box.x + box.width / 2, 1);
  expect(origin?.[1]).toBeCloseTo(box.y + box.height / 2, 1);
  await capture("enter");
  await expect(ticketTitle(page)).toBeVisible({ timeout: 15000 });
  await writeFile(join(directory, "timings.json"), JSON.stringify(timings, null, 2));
});
