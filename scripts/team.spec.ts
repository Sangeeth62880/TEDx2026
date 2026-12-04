import { test, expect, type Page } from "@playwright/test";
import { content, siteCopy } from "../src/content/content";
import { enterExperience } from "./intro";
import { teamRoster } from "../src/lib/teamRoster";

const roster = teamRoster(content.team);
const name = ({ member }: typeof roster[number]) => `${member.name}, ${member.role}`;
const openSite = async (page: Page, hash = "") => {
  await page.goto("/?quality=high" + hash);
  await enterExperience(page);
};

test("Team wall keeps the roster in one viewport and the pin out of page flow", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const team = page.locator("#team");
  const dimensions = await team.evaluate(node => ({
    section: node.getBoundingClientRect().height, screen: innerHeight,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  expect(dimensions.section / dimensions.screen + 1).toBeLessThanOrEqual(2.2);
  expect(dimensions.overflow).toBe(0);
  await expect(team.locator(".pin-spacer")).toHaveCount(0);
  await expect(team.getByRole("button", { name: name(roster[0]), exact: true })).toHaveCount(1);
  await expect(page.locator("[data-team-overlay], [data-team-lens]")).toHaveCount(0);
  if (info.project.name === "390") {
    await expect(team.locator("[data-team-wall] button").first()).toHaveCSS("text-align", "left");
  }
});

test("Team overlay opens at the selected member and restores scroll and keyboard focus", async ({ page }, info) => {
  await openSite(page);
  const team = page.locator("#team");
  const tile = team.getByRole("button", { name: name(roster[4]), exact: true });
  await tile.scrollIntoViewIfNeeded();
  const wall = team.locator('[data-team-lens="wall"]');
  await expect(wall).toHaveAttribute("data-atlas", new RegExp(`x${roster.length}$`), { timeout: 15000 });
  await team.getByRole("button", { name: /VIEW THE TEAM/ }).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
  await expect(tile).toBeFocused();
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: siteCopy.navigation.team });
  const close = dialog.getByRole("button", { name: /CLOSE/ });
  await expect(close).toBeFocused();
  await expect(dialog).toHaveAttribute("data-member", "4");
  await expect(dialog.locator('[data-team-lens="overlay"]')).toHaveAttribute("data-atlas", new RegExp(`x${roster.length}$`));
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAttribute("data-member", "5");
  const rail = dialog.locator("[data-team-rail]");
  await expect(rail).toHaveCSS("overflow-x", "auto");
  await expect(rail).toHaveCSS("scroll-snap-type", "none");
  const centered = await rail.evaluate(el => {
    const node = el.querySelector("[data-team-node]")!;
    return Math.round(node.getBoundingClientRect().width * 5);
  });
  await expect.poll(() => rail.evaluate(el => el.scrollLeft)).toBeCloseTo(centered, -1);

  const initialX = await rail.evaluate(el => el.scrollLeft);
  const box = (await rail.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 80);
  await expect.poll(() => rail.evaluate(el => el.scrollLeft)).toBe(initialX + 80);
  await expect(dialog).toHaveAttribute("data-member", "5");
  if (info.project.name !== "390") {
    await dialog.locator("[data-team-jump='13']").click();
    await expect(dialog).toHaveAttribute("data-member", "13");
  }
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(tile).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect(new URL(page.url()).hash).toBe("");
  await expect(page.locator('[data-team-lens="overlay"]')).toHaveCount(0);
});

test("Team deep link opens the selected member and browser Back closes it", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "The desktop and mobile paths are covered at 1440 and 390.");
  const target = info.project.name === "390" ? 0 : 10;
  await openSite(page, target === 0 ? "#team" : "#team-" + roster[target].slug);
  const dialog = page.getByRole("dialog", { name: siteCopy.navigation.team });
  await expect(dialog).toHaveAttribute("data-member", String(target));
  const scroll = await page.evaluate(() => scrollY);
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  expect(new URL(page.url()).hash).toBe("");
});
