import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";
const output = process.env.TEDX_FINALE_DIR ?? "test-results/finale";
const place = (page: Page, selector: string, top: number) => page.locator(selector).evaluate((node, y) =>
  window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top - innerHeight * y), top);

test("Finale provides booking status, local time and a route back", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(production ? "/?status=open" : "/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator("#tickets")).toHaveAttribute("data-ticket-status", "soon");
  await expect(page.getByRole("link", { name: siteCopy.notify })).toHaveAttribute("href", /^mailto:/);
  const clock = page.locator("#footer time");
  const initial = await clock.getAttribute("datetime");
  await expect(clock).not.toHaveAttribute("datetime", initial!);
  await expect(page.locator("#footer")).toContainText(siteCopy.licence);
  await page.getByRole("link", { name: siteCopy.backToTop }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);

  if (info.project.name === "390") {
    await page.getByRole("button", { name: siteCopy.navigation.menu }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link")).toHaveCount(7);
    await page.screenshot({ path: join(output, "390", "menu-still.jpg") });
    await menu.getByRole("link", { name: siteCopy.navigation.store }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/#store$/);
  }

  const missing = await page.goto("/missing-finale");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: siteCopy.anomalyDetected })).toBeVisible();
  await expect(page.getByRole("link", { name: siteCopy.returnHome })).toHaveAttribute("href", "/");
  if (!production) await page.screenshot({ path: join(output, info.project.name, "404.jpg") });
});

test("Finale scroll transitions and booking states", async ({ page }, info) => {
  test.skip(production, "The status preview is development only.");
  test.setTimeout(150000);
  const path = (file: string) => join(output, info.project.name, file + ".jpg");
  await page.goto("/?team=live&status=open");
  if (info.project.name === "390") await enterExperience(page);
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  await place(page, "#store", 1.1);
  await place(page, "#store", .38);
  await expect(page.locator("#store")).toHaveAttribute("data-scanning", "");
  await page.screenshot({ path: path("t5-scan") });
  await expect(page.locator("#store")).not.toHaveAttribute("data-scanning", "");
  await page.screenshot({ path: path("store") });

  for (const [key, top] of [["early", .67], ["mid", .39], ["settled", .035]] as const) {
    await place(page, "#tickets", top);
    await expect.poll(async () => Number(await page.locator("#tickets").getAttribute("data-gather"))).toBeCloseTo(Math.min(1, (.84 - top)/.79), 1);
    await page.screenshot({ path: path("t6-" + key) });
  }
  const reserve = page.getByRole("link", { name: siteCopy.reserve });
  const box = (await reserve.boundingBox())!;
  if (info.project.name !== "390") {
    await page.mouse.move(box.x + box.width * .35, Math.min(box.y + 25, page.viewportSize()!.height - 15));
    await expect(reserve.locator("[data-erosion-mask]")).toHaveCSS("clip-path", "inset(100%)");
    await page.screenshot({ path: path("open-hover") });
    await page.mouse.move(0, 0);
  } else {
    await page.screenshot({ path: path("open-touch") });
  }

  for (const [key, top] of [["early", .82], ["mid", .62], ["settled", .08]] as const) {
    await place(page, "#footer", top);
    await expect.poll(async () => Number(await page.locator("#footer").getAttribute("data-restore"))).toBeCloseTo(Math.min(1, (.94 - top)/.64), 1);
    await expect(page.locator("canvas[data-footer-field]")).toHaveCount(1);
    await page.screenshot({ path: path("t7-" + key) });
  }

  for (const status of ["soon", "soldout"]) {
    await page.goto("/?team=live&status=" + status);
    await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
    await expect(page.locator("#tickets")).toHaveAttribute("data-ticket-status", status);
    await place(page, "#tickets", .01);
    const action = status === "soon" ? page.getByRole("link", { name: siteCopy.notify }) : page.getByRole("button", { name: siteCopy.soldOut });
    if (status === "soldout") await expect(action).toBeDisabled();
    if (info.project.name !== "390") await action.hover();
    await page.screenshot({ path: path(status) });
  }
});
