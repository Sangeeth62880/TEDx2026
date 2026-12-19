import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ParticleBudget } from "../src/gl/ParticleBudget";
import { artwork, siteCopy } from "../src/content/content";

test("particle budget reduces a slow two-second window by 25% and excludes a pause", ({}, info) => {
  test.skip(info.project.name !== "1440", "Timestamp simulation is independent of viewport.");
  const budget = new ParticleBudget(40_000, 1_800);
  for (let t = 0; t <= 2000; t += 25) {
    budget.sample(t);
    if (t < 2000) expect(budget.count).toBe(40_000);
  }
  expect(budget.count).toBe(30_000);
  budget.resetWindow();
  for (let t = 30_000; t <= 32_000; t += 16) budget.sample(t);
  expect(budget.count).toBe(30_000);
  for (let t = 32_025; t <= 34_025; t += 25) budget.sample(t);
  expect(budget.count).toBe(22_500);
});

test("production omits laboratory routes and private preview strings", async ({ request }, info) => {
  test.skip(process.env.TEDX_PLAYWRIGHT_SERVER !== "production" || info.project.name !== "1440", "Check production artifacts once.");
  for (const route of ["/lab/global", "/lab/type", "/lab/tokens"]) {
    expect((await request.get(route)).status()).toBe(404);
  }
  const html = await (await request.get("/?debug=hero&status=open")).text();
  expect(html).toContain('id="theme"');
  expect(html).toContain('id="past-speakers"');
  expect(html).not.toContain('data-ticket-gateway');
  expect(html).not.toContain("TODO");
  // The address can neither open registration nor bring in fixture tiers.
  const status = (page: string) => page.match(/data-status="([^"]*)"/)?.[1];
  const tickets = await (await request.get("/tickets?status=open&tiers=fixture")).text();
  expect(tickets).toContain('id="tickets-page"');
  expect(status(tickets)).toBeTruthy();
  expect(status(tickets)).toBe(status(await (await request.get("/tickets")).text()));
  expect(tickets).not.toMatch(/TODO|Test tier A|example\.invalid/);
  for (const directory of [".next/server/app", ".next/static/chunks"]) {
    const entries = await readdir(directory, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(js|map)$/.test(entry.name)) continue;
      const path = join(entry.parentPath, entry.name);
      expect(await readFile(path, "utf8"), path).not.toMatch(/MOCK SPEAKER|FIXTURE \d|\/lab\/(global|type|tokens)/);
    }
  }
});

test("reduced motion keeps a static hero, a named loader logo and keyboard access", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**" + artwork.hero.depth, async route => {
    await page.waitForTimeout(380);
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(".calibration").getByAltText(artwork.logo.alt)).toHaveCount(1);
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator("[data-hero-painted]")).toHaveCount(1);
  await expect(page.locator("[data-dust-count]")).toHaveCount(0);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: siteCopy.navigation.skip })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#hero")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: siteCopy.exploreSpeakers })).toBeFocused();

  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const target = await page.evaluate(() => {
      const active = document.activeElement!;
      return active.closest("#footer") ? "footer" : active.closest("#past-speakers") ? "past-speakers" :
        active.closest("#journey") ? "journey" : "";
    });
    seen.add(target);
    if (target === "footer") break;
  }
  expect([...seen], info.project.name).toEqual(expect.arrayContaining(["journey", "footer"]));
});

test("touch-first rendering plays the introduction without user input", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch navigation policy only.");
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveAttribute("data-still", "false");
  await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator("[data-hero-painted]")).toHaveCount(1);
  await expect(page.locator("[data-hero-fallback] img")).toBeHidden();
});

test("static markup fits the narrow and wide edge states", async ({ browser }, info) => {
  test.skip(info.project.name !== "1440", "The test sets its own viewport widths.");
  for (const width of [320, 2560]) {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width, height: 900 } });
    try {
      const url = info.project.use.baseURL!;
      await page.goto(url);
      await expect(page.locator("[data-hero-fallback] img")).toBeVisible();
      await expect(page.locator(".calibration")).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    } finally { await page.close(); }
  }
});
