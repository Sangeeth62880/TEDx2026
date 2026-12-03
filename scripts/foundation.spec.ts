import { expect, test } from "@playwright/test";
import { content, labCopy, siteCopy, TODO, tba } from "../src/content/content";

test("home serves the hero and its metadata with three local font preloads", async ({ page, isMobile }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: content.event.title, level: 1 })).toBeVisible();
  await expect(page.locator("#hero").getByText(tba(), { exact: true })).toHaveCount(2);
  if (isMobile) await expect(page.locator("[data-hero-fallback] img")).toBeVisible();
  else await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  await expect(page.locator('a[href^="/lab"]')).toHaveCount(0);

  await expect(page.locator("[data-site-header] img")).toHaveAttribute("src", /tedxcusat-lockup/);
  const assets = await page.locator('link[rel="preload"][as="font"]').evaluateAll(
    nodes => nodes.map(node => (node as HTMLLinkElement).href));
  expect(assets).toHaveLength(3);
  expect(assets.every((url) => url.startsWith(new URL(page.url()).origin) && url.endsWith(".woff2"))).toBe(true);
});

test("type lab renders 24 combinations with supported width controls", async ({ page }) => {
  test.skip(process.env.TEDX_PLAYWRIGHT_SERVER === "production", "Lab routes are development-only.");
  await page.goto("/lab/type");
  const { display, body, mono } = labCopy;
  const displayPicker = page.getByLabel(display, { exact: true });
  const bodyPicker = page.getByLabel(body, { exact: true });
  const monoPicker = page.getByLabel(mono, { exact: true });
  await expect(displayPicker.locator("option")).toHaveCount(4);
  await expect(bodyPicker.locator("option")).toHaveCount(3);
  await expect(monoPicker.locator("option")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: siteCopy.about })).toBeVisible();
  await expect(page.getByText(content.about.statement, { exact: true })).toBeVisible();
  await expect(page.getByText(`${siteCopy.date} ${tba()}`, { exact: true })).toBeVisible();

  const specimen = page.locator("#specimen-heading");
  await page.evaluate(() => document.fonts.ready);
  const restingWidth = await specimen.evaluate((element) => element.getBoundingClientRect().width);
  await expect(specimen).toHaveCSS("font-variation-settings", '"wdth" 112');
  const button = page.getByRole("button", { name: labCopy.widthTest });
  await button.focus();
  await page.keyboard.press("Space");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(specimen).toHaveCSS("font-variation-settings", '"wdth" 124');
  expect(await specimen.evaluate((element) => element.getBoundingClientRect().width)).toBeGreaterThan(restingWidth);

  await displayPicker.selectOption("bricolage");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(specimen).toHaveCSS("font-variation-settings", '"wdth" 100');

  for (const id of ["unbounded", "syne"]) {
    await displayPicker.selectOption(id);
    await expect(page.getByRole("button", { name: labCopy.widthUnavailable })).toBeDisabled();
    const fitsFrame = await specimen.evaluate(async (element) => {
      await new Promise(requestAnimationFrame);
      await document.fonts.ready;
      const frame = element.parentElement!;
      const rightPadding = parseFloat(getComputedStyle(frame).paddingRight);
      return element.getBoundingClientRect().right <= frame.getBoundingClientRect().right - rightPadding;
    });
    expect(fitsFrame).toBe(true);
  }

  await bodyPicker.selectOption("instrument");
  await monoPicker.selectOption("jetbrains");
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await document.fonts.ready;
  });
  const fonts = await page.evaluate(() => [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family));
  expect(fonts.join(" ")).toMatch(/syne/i);
  expect(fonts.join(" ")).toMatch(/instrument/i);
  expect(fonts.join(" ")).toMatch(/jetbrains/i);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await displayPicker.selectOption("anybody");
  await expect(specimen).toHaveCSS("transition-duration", "0s");
  await button.click();
  await expect(specimen).toHaveCSS("font-variation-settings", '"wdth" 124');
});

test("token lab renders the palette, type scale and spacing", async ({ page }) => {
  test.skip(process.env.TEDX_PLAYWRIGHT_SERVER === "production", "Lab routes are development-only.");
  await page.goto("/lab/tokens");
  for (const heading of [labCopy.palette, labCopy.typeScale, labCopy.spacing]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(page.getByText("--red-hot", { exact: true })).toBeVisible();
  await expect(page.getByText("--type-hero", { exact: true })).toBeVisible();
  await expect(page.getByText("--gutter", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => window.innerWidth));
});

test("event content is limited to the approved copy and TODO values", () => {
  expect(content.event).toEqual({ title: "ANOMALY", date: TODO, venue: TODO, status: TODO, ticketUrl: TODO });
  expect(content.about.statement).toBe(
    "TEDxCUSAT is an independently organized TEDx event at Cochin University of Science and Technology. With ANOMALY, we’re exploring what becomes visible when familiar patterns break.",
  );
  expect(content.editions.map(({ year, name, theme }) => [year, theme === TODO ? name : `${name}: ${theme}`])).toEqual([
    [2019, "Un-Quintessential"],
    [2021, "Pause. Reset. Restart."],
    [2022, "Transcendence: Beyond All Bounds"],
    [2023, "Divergence: Reframing Radicals"],
    [2024, "Kaleidoscope: Alchemy of Voices"],
    [2026, "Genesis: From Concept to Impact"],
  ]);
  expect(content.editions.every(({ photos }) => photos.length === 1 && photos[0] === TODO)).toBe(true);
  expect([content.speakers, content.team, content.merch]).toEqual([[], [], []]);
  expect(content.contact).toEqual({ email: "outreach@tedxcusat.in", instagram: TODO, linkedin: TODO });
});
