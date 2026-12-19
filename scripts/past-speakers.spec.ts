import { expect, test, type Page } from "@playwright/test";
import { siteFooter } from "../src/data/footer";
import { pastEditions, pastSpeakersSection as config } from "../src/data/pastSpeakers";
import { enterExperience } from "./intro";

const scroller = (page: Page) => page.locator("[data-archive-scroller]");
const left = (page: Page) => scroller(page).evaluate(node => node.scrollLeft);
const y = (page: Page) => page.evaluate(() => scrollY);
const triggers = (page: Page) => page.evaluate(() => new Promise<number>(resolve =>
  window.dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: (all: unknown[]) => resolve(all.length) }))));
const jump = (page: Page, selector: string, top: number) => page.locator(selector).evaluate((node, at) =>
  scrollTo({ top: scrollY + node.getBoundingClientRect().top - innerHeight * at, behavior: "instant" }), top);
const end = (page: Page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
/** The card at the start of the row, "end" at the far end, or -1 between cards. */
const card = (page: Page) => scroller(page).evaluate(node => {
  if (Math.abs(node.scrollLeft - (node.scrollWidth - node.clientWidth)) < 1.5) return "end";
  const cards = [...node.querySelectorAll<HTMLElement>("li")];
  return cards.findIndex(item => Math.abs(item.offsetLeft - cards[0].offsetLeft - node.scrollLeft) < 1.5);
});
const rests = (page: Page, at: number | "end") => expect.poll(() => card(page)).toBe(at);
const snaps = (page: Page) => expect.poll(() => card(page)).not.toBe(-1);

const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  return errors;
};
async function open(page: Page) {
  const errors = watch(page);
  await page.goto("/?perf&quality=low");
  await enterExperience(page);
  await jump(page, "#past-speakers", 0);
  await expect(page.locator("#past-speakers")).toHaveAttribute("data-row-seen", "");
  await page.waitForTimeout(900);
  return errors;
}

test.beforeEach(({}, info) => { test.skip(info.project.name !== "1440", "Desktop only."); });

test("wheel, shift+wheel and a sideways swipe go to the right scroller", async ({ page }) => {
  const errors = await open(page);
  const box = (await scroller(page).boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 150);
  const before = await y(page);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => y(page)).toBeGreaterThan(before + 150);
  expect(await left(page)).toBe(0);
  await jump(page, "#past-speakers", 0);
  await page.waitForTimeout(300);
  const rest = await y(page);
  // A trackpad swipe is never perfectly level.
  for (let i = 0; i < 2; i++) await page.mouse.wheel(300, 10);
  await expect.poll(() => left(page)).toBeGreaterThan(400);
  await page.waitForTimeout(700);
  await snaps(page);
  const swiped = await left(page);
  // macOS reports shift+wheel as a horizontal delta.
  await page.keyboard.down("Shift");
  await page.mouse.wheel(-500, 0);
  await expect.poll(() => left(page)).toBeLessThan(swiped - 100);
  await snaps(page);
  expect(Math.abs(await y(page) - rest)).toBeLessThan(2);
  // Elsewhere the delta can stay vertical, and Lenis must leave it to the browser.
  const taken = page.evaluate(() => new Promise(resolve => window.addEventListener("wheel", event => setTimeout(() => resolve(event.defaultPrevented)), { once: true })));
  await page.mouse.wheel(0, 300);
  expect(await taken).toBe(false);
  await page.keyboard.up("Shift");
  expect(errors).toEqual([]);
});

test("buttons, keys and the ruler move one card and stop at the ends", async ({ page }) => {
  await open(page);
  const prev = page.getByRole("button", { name: config.copy.previous, exact: true });
  const next = page.getByRole("button", { name: config.copy.next, exact: true });
  const bar = page.locator("[data-archive-ruler] span");
  const ratio = () => bar.evaluate(node => {
    const ruler = node.parentElement!.getBoundingClientRect(), mark = node.getBoundingClientRect();
    return [(mark.left - ruler.left) / ruler.width, mark.width / ruler.width];
  });
  await expect(prev).toHaveAttribute("aria-disabled", "true");
  await expect(next).toHaveAttribute("aria-disabled", "false");
  const [from, width] = await ratio();
  expect(from).toBeCloseTo(0, 2);
  await next.click();
  await rests(page, 1);
  await expect(prev).toHaveAttribute("aria-disabled", "false");
  // Two quick presses count as two cards.
  await next.click(); await next.click();
  await rests(page, "end");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  expect((await ratio())[0]).toBeCloseTo(1 - width, 2);
  await prev.click();
  await rests(page, 2);
  await scroller(page).focus();
  await page.keyboard.press("ArrowLeft");
  await rests(page, 1);
  await page.locator("[data-archive-card]").nth(1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-archive-card]").nth(2)).toBeFocused();
  await rests(page, 2);
});

test("dragging snaps to a card and never clicks a link", async ({ page }) => {
  await open(page);
  // No speaker has a link yet, so the test adds one.
  await page.locator("[data-archive-card] h3").nth(1).evaluate(node => {
    node.innerHTML = `<a href="#clicked">${node.textContent}</a>`;
    Object.assign(window, { clicks: 0 });
    node.firstElementChild!.addEventListener("click", event => { event.preventDefault(); (window as unknown as { clicks: number }).clicks++; });
  });
  const clicks = () => page.evaluate(() => (window as unknown as { clicks: number }).clicks);
  const link = (await page.locator("[data-archive-card] h3 a").boundingBox())!;
  const x = link.x + link.width / 2, at = link.y + link.height / 2;
  await page.mouse.move(x, at);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(x - i * 22, at); await page.waitForTimeout(12); }
  await page.mouse.up();
  await expect(scroller(page)).not.toHaveAttribute("data-dragging");
  await snaps(page);
  expect(await left(page)).toBeGreaterThan(200);
  expect(await clicks()).toBe(0);
  const moved = (await page.locator("[data-archive-card] h3 a").boundingBox())!;
  const before = await left(page);
  await page.mouse.move(moved.x + 60, at);
  await page.mouse.down(); await page.mouse.move(moved.x + 56, at); await page.mouse.up();
  expect(await clicks()).toBe(1);
  expect(await left(page)).toBe(before);
});

test("switching edition swaps the cards and returns to the start", async ({ page }) => {
  test.skip(pastEditions.length < 2, "One edition shows a plain tag.");
  await open(page);
  await page.getByRole("button", { name: config.copy.next, exact: true }).click();
  await rests(page, 1);
  const [first, second] = pastEditions, group = page.getByRole("group", { name: config.copy.editions });
  for (const edition of [second, first]) {
    await group.getByRole("button", { name: edition.name }).click();
    await expect(page.locator("[data-archive-card] h3")).toHaveText(edition.speakers.map(speaker => speaker.name));
    await expect(page.locator("#past-speakers header")).toContainText(edition.date, { ignoreCase: true });
    expect(await left(page)).toBe(0);
    await expect(group.getByRole("button", { name: edition.name })).toHaveAttribute("aria-pressed", "true");
  }
});

test("every bio fits its clamp", async ({ page }) => {
  await open(page);
  const cut: string[] = [];
  for (const width of [1024, 1152, 1280, 1440, 1728, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const edition of pastEditions) {
      if (pastEditions.length > 1) await page.getByRole("group", { name: config.copy.editions }).getByRole("button", { name: edition.name }).click();
      await expect(page.locator("[data-archive-card] h3").first()).toHaveText(edition.speakers[0].name);
      cut.push(...await page.locator("[data-archive-bio]").evaluateAll((nodes, at) => nodes
        .filter(node => node.scrollHeight > node.clientHeight + 1)
        .map(node => `${at}: ${node.closest("article")!.querySelector("h3")!.textContent}`), width));
    }
  }
  expect(cut).toEqual([]);
});

test("the footer builds with the scroll, reverses, and leaves the triggers alone", async ({ page }) => {
  const errors = await open(page);
  const count = await triggers(page);
  const state = () => page.evaluate(() => {
    const shift = (node: Element) => new DOMMatrix(getComputedStyle(node).transform);
    const recede = document.querySelector("[data-footer-recede]")!;
    return {
      hair: shift(document.querySelector("[data-footer-hair]")!).a,
      columns: [...document.querySelectorAll("[data-footer-column]")].map(node => +getComputedStyle(node).opacity),
      letters: [...document.querySelectorAll("[data-footer-letter]")].map(node => Math.round(shift(node).f)),
      above: [+getComputedStyle(recede).opacity, Math.round(shift(recede).f)],
    };
  });
  await jump(page, "#countdown", 0);
  await page.waitForTimeout(300);
  const hidden = await state();
  expect(hidden.hair).toBe(0);
  expect(hidden.columns).toEqual(Array(3).fill(siteFooter.enter.opacity));
  expect(Math.min(...hidden.letters)).toBeGreaterThan(100);
  expect(hidden.above).toEqual([1, 0]);
  for (let i = 0; i < 2; i++) {
    await end(page);
    await expect.poll(state).toEqual({ hair: 1, columns: [1, 1, 1], letters: hidden.letters.map(() => 0), above: [siteFooter.wordmark.recede.opacity, siteFooter.wordmark.recede.shiftPx] });
    await jump(page, "#countdown", 0);
    await expect.poll(state).toEqual(hidden);
  }
  expect(await triggers(page)).toBe(count);
  expect(errors).toEqual([]);
});

test("footer links work from home and Team, and Back to top returns", async ({ page }) => {
  const errors = await open(page);
  const footer = page.locator("#footer"), nav = footer.getByRole("navigation", { name: siteFooter.copy.navigation });
  const idle = () => expect(page.locator("html:not([data-route-changing]):not([data-loading])")).toHaveCount(1, { timeout: 20000 });
  const top = (id: string) => page.locator("#" + id).evaluate(node => node.getBoundingClientRect().top);
  await end(page);
  await nav.getByRole("link", { name: "About" }).click();
  await expect.poll(() => top("about").then(Math.abs), { timeout: 8000 }).toBeLessThan(120);
  await end(page);
  await footer.getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => y(page), { timeout: 8000 }).toBe(0);
  await end(page);
  await nav.getByRole("link", { name: "Team" }).click();
  await expect(page).toHaveURL(/\/team$/);
  await idle();
  const count = await triggers(page);
  await end(page);
  await expect(footer.locator("[data-footer-letter]").last()).toBeInViewport();
  await footer.getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => y(page), { timeout: 8000 }).toBe(0);
  expect(await triggers(page)).toBe(count);
  await end(page);
  await nav.getByRole("link", { name: "Journey" }).click();
  await expect(page).toHaveURL(/\/#journey$/);
  await idle();
  await expect.poll(() => top("journey").then(Math.abs), { timeout: 8000 }).toBeLessThan(120);
  await end(page);
  await nav.getByRole("link", { name: "Merch" }).click();
  await expect(page).toHaveURL(/\/merch$/);
  expect(errors).toEqual([]);
});

test("reduced motion shows everything with a plain fade", async ({ page }) => {
  const errors = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?perf");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  await jump(page, "#past-speakers", 0);
  await page.getByRole("button", { name: config.copy.next, exact: true }).click();
  await rests(page, 1);
  await expect(page.locator("[data-archive-card] h3").first()).toBeVisible();
  await end(page);
  await expect.poll(() => page.locator("#footer").evaluate(node => getComputedStyle(node).opacity)).toBe("1");
  for (const letter of await page.locator("[data-footer-letter]").all())
    expect(await letter.evaluate(node => getComputedStyle(node).transform)).toBe("none");
  await page.locator("#footer").getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => y(page)).toBe(0);
  expect(errors).toEqual([]);
});
