import { expect, test } from "@playwright/test";
import { content, labCopy, siteCopy, TODO, tba } from "../src/content/content";
import { members } from "../src/data/team";

test("home serves the hero and its metadata with three local font preloads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: content.event.title, level: 1 })).toBeVisible();
  await expect(page.locator("#hero").getByText(`DATE ${tba(content.event.date)}`, { exact: true })).toBeVisible();
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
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

test("the dated archive and the upcoming event have distinct records", () => {
  expect(content.event).toMatchObject({
    title: "ANOMALY", year: TODO, date: "January 10, 2027", calendarDate: "2027-01-10",
    venue: TODO, status: TODO, ticketUrl: TODO,
  });
  expect(content.editions.map(({ year }) => year)).toEqual([2019, 2021, 2022, 2023, 2024, 2026]);
  expect(content.editions.at(-1)).toMatchObject({ name: "Genesis", date: "Saturday, January 31, 2026" });
  expect(content.editions[4].speakers).toHaveLength(6);
  expect(members).toHaveLength(28);
  expect(Object.keys(content.merchPhotos)).toEqual(["genesis-tee", "genesis-hoodie"]);
});

test("Every page carries the TEDx favicon set", async ({ page, request }, info) => {
  test.skip(info.project.name !== "1440", "The head is the same at every size.");
  for (const path of ["/", "/team", "/merch", "/tickets"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const icons = await page.locator('link[rel~="icon"], link[rel="apple-touch-icon"]').evaluateAll(nodes => nodes.map(node => new URL((node as HTMLLinkElement).href).pathname));
    expect(icons, path).toEqual(["/favicon.ico", "/favicon-16.png", "/favicon-32.png", "/favicon.svg", "/apple-touch-icon.png"]);
    for (const icon of icons) expect((await request.get(icon)).status(), icon).toBe(200);
  }
});
