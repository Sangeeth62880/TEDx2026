import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_NAV_DIR ?? "test-results/navigation";

test("Fixed navigation retracts, follows the scroll and announces anchor arrival", async ({ page }, info) => {
  await page.addInitScript(() => {
    window.addEventListener("anchor:arrive", event => {
      const section = (event as CustomEvent<HTMLElement>).detail;
      document.documentElement.dataset.testArrival = section.id;
      queueMicrotask(() => {
        document.documentElement.dataset.testHudArrival = document.querySelector("[data-hud-section]")?.textContent ?? "";
      });
    });
  });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const header = page.locator("[data-site-header]");
  const heroTitle = page.getByRole("heading", { name: "ANOMALY", level: 1 });
  const desktop = info.project.name !== "390";
  const path = (key: string) => join(output, info.project.name, key + ".jpg");
  const scroll = (y: number) => page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), y);
  const aboutTop = await page.locator("#about").evaluate(node => node.getBoundingClientRect().top + scrollY);
  const headerHeight = (await header.boundingBox())!.height;
  expect((await heroTitle.boundingBox())!.y).toBeGreaterThan(headerHeight);
  await expect(header).toHaveCSS("position", "fixed");
  await expect(header.locator("[data-nav-rail]")).toHaveCSS("transition-timing-function", /steps\(3/);
  await page.screenshot({ path: path("01-hero") });

  const titleY = await heroTitle.evaluate(node => Math.ceil(node.getBoundingClientRect().top + scrollY));
  await scroll(titleY + 25);
  await scroll(titleY - 20);
  await expect(header).toHaveAttribute("data-retracted", "");
  await scroll(aboutTop + 200);
  await expect(header).toHaveAttribute("data-retracted", "");
  if (desktop) await expect(header.getByRole("link", { name: siteCopy.navigation.about })).toHaveAttribute("aria-current", "location");
  await page.waitForTimeout(240);
  await page.screenshot({ path: path("02-hidden") });

  await scroll(aboutTop + 75);
  await expect(header).not.toHaveAttribute("data-retracted", "");
  await page.waitForTimeout(240);
  await page.screenshot({ path: path("03-restored") });

  if (!desktop) {
    await header.getByRole("button", { name: siteCopy.navigation.menu }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link", { name: siteCopy.navigation.about })).toHaveAttribute("aria-current", "location");
    await page.screenshot({ path: path("04-menu") });
    await menu.getByRole("link", { name: siteCopy.navigation.team }).tap();
  } else {
    const nav = header.getByRole("navigation", { name: siteCopy.navigation.label });
    await expect(nav.getByRole("link")).toHaveCount(6);
    await nav.getByRole("link", { name: siteCopy.navigation.team }).click();
  }

  await expect(page).toHaveURL(/#team$/);
  const root = page.locator("html");
  if (desktop) await page.mouse.move(0, 0);
  await expect(root).not.toHaveAttribute("data-test-arrival", "team", { timeout: 12_000 });
  await page.screenshot({ path: path("05-scroll") });
  await expect(root).toHaveAttribute("data-test-arrival", "team", { timeout: 12_000 });
  const firstHudFrame = await root.getAttribute("data-test-hud-arrival");
  expect(firstHudFrame).toMatch(/^05 \/ /);
  expect(firstHudFrame).not.toBe("05 / OBSERVERS");
  await expect(page.locator("[data-hud-section]")).toHaveText("05 / OBSERVERS");
  await expect(page.locator("#team")).toBeFocused();
  await expect(page.locator("[data-team-overlay]")).toHaveCount(0);
  const arrivalTop = await page.locator("#team").evaluate(node => node.getBoundingClientRect().top);
  expect(arrivalTop).toBeCloseTo(headerHeight + 1, 0);
  if (desktop) await expect(header.getByRole("link", { name: siteCopy.navigation.team })).toHaveAttribute("aria-current", "location");
  await page.screenshot({ path: path("06-arrival") });
  if (desktop) {
    await scroll((await page.evaluate(() => scrollY)) - 20);
    await expect(header).not.toHaveAttribute("data-retracted", "");
    await page.waitForTimeout(240);
    await page.screenshot({ path: path("07-current") });
  }
});

test("Skip link, header links and the mobile dialog remain keyboard reachable", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const header = page.locator("[data-site-header]");
  const skip = header.getByRole("link", { name: siteCopy.navigation.skip });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("clip-path", "none");
  await page.keyboard.press("Enter");
  await expect(page.locator("#hero")).toBeFocused();

  await skip.focus();
  await page.keyboard.press("Tab");
  await expect(header.getByRole("link", { name: "TEDxCUSAT" })).toBeFocused();
  if (info.project.name === "390") {
    await page.keyboard.press("Tab");
    const menu = header.getByRole("button", { name: siteCopy.navigation.menu });
    await expect(menu).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog").getByRole("button", { name: siteCopy.close })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
  } else {
    for (const label of ["About", "Journey", "Speakers", "Team", "Merch", "Tickets"]) {
      await page.keyboard.press("Tab");
      await expect(header.getByRole("link", { name: label, exact: true })).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(page.locator("#tickets")).toBeFocused();
    await expect(header.getByRole("link", { name: "Tickets" })).toHaveAttribute("aria-current", "location");
  }
});
