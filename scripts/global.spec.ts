import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { join } from "node:path";
import { globalCopy as copy, siteCopy } from "../src/content/content";

test.skip(process.env.TEDX_PLAYWRIGHT_SERVER === "production", "The component lab is development-only.");

async function boot(page: Page, clock = true) {
  if (clock) await page.clock.install();
  await page.addInitScript(() => {
    const shifts: { value: number; nodes: string[] }[] = [];
    const bursts: unknown[] = [];
    Object.assign(window, { shifts, bursts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, sources } = entry as PerformanceEntry & { value: number; sources: { node: Element | null }[] };
        shifts.push({ value, nodes: sources.map(({ node }) => node?.className?.toString() ?? "") });
      }
    }).observe({ type: "layout-shift", buffered: true });
    window.addEventListener("dust:burst", (event) => bursts.push((event as CustomEvent).detail));
  });
  await page.goto("/lab/global");
  await expect(page.locator("html")).toHaveClass(/lenis/);
  await page.evaluate(() => document.fonts.ready);
  if (clock) {
    const time = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(time + 1000);
  }
}

async function capture(page: Page, info: TestInfo, name: string, regions: Locator[] = []) {
  const output = process.env.TEDX_P1_SEQUENCES;
  if (!output || (info.project.name !== "1440" && name !== "touch")) return;
  const boxes = await Promise.all(regions.map((region) => region.boundingBox()));
  const boxesInView = boxes.filter((box) => box !== null);
  const view = page.viewportSize()!;
  const minX = Math.max(0, Math.floor(Math.min(...boxesInView.map((box) => box.x)) - 32));
  const minY = Math.max(0, Math.floor(Math.min(...boxesInView.map((box) => box.y)) - 28));
  const maxX = Math.min(view.width, Math.ceil(Math.max(...boxesInView.map((box) => box.x + box.width)) + 32));
  const maxY = Math.min(view.height, Math.ceil(Math.max(...boxesInView.map((box) => box.y + box.height)) + 28));
  const clip = boxesInView.length ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : undefined;
  await page.screenshot({ path: join(output, `${name}.png`), clip });
}

async function scrollToViewport(locator: Locator, fraction: number) {
  await locator.evaluate((node, value) => {
    const y = scrollY + node.getBoundingClientRect().top - innerHeight * value;
    window.scrollTo({ top: y, behavior: "instant" });
    window.dispatchEvent(new Event("scroll"));
  }, fraction);
}

test("hover dissolves the button, scrambles the nav and joins the underline, and nothing follows the mouse", async ({ page, isMobile }) => {
  test.skip(isMobile, "Hover needs a fine pointer.");
  await boot(page);
  // Only shifts caused by the mouse count, not the ones from loading.
  await page.evaluate(() => { ((window as Window & { shifts?: unknown[] }).shifts ?? []).length = 0; });
  const primary = page.getByRole("button", { name: siteCopy.button });
  const text = page.getByRole("link", { name: copy.scrollToMotion });
  const nav = page.getByRole("link", { name: copy.sections.motion.name, exact: true });
  const fill = primary.locator("[data-primary-fill]"), word = nav.locator("[data-nav-label]");
  const name = copy.sections.motion.name.toUpperCase();
  const enter = async (control: Locator) => {
    const box = (await control.boundingBox())!;
    await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2);
  };

  const box = await primary.boundingBox();
  await enter(primary);
  await page.clock.runFor(100);
  expect(await fill.evaluate(node => node.style.clipPath)).toContain("path(");
  await page.clock.runFor(300);
  await expect(fill).toHaveCSS("clip-path", "inset(100%)");
  await page.mouse.move(box!.x + box!.width * .9, box!.y + box!.height * .8);
  await page.clock.runFor(400);
  expect(await primary.boundingBox()).toEqual(box);
  await expect(primary.locator("span").first()).toHaveCSS("transform", "none");

  await enter(nav);
  await page.clock.runFor(50);
  await expect(fill).not.toHaveCSS("clip-path", "inset(100%)");
  await expect(word).not.toHaveText(name);
  await page.clock.runFor(400);
  await expect(fill).toHaveCSS("clip-path", "none");
  await expect(word).toHaveText(name);

  await enter(text);
  await page.clock.runFor(48);
  await expect(text).toHaveAttribute("data-underline", "shift");
  await page.clock.runFor(120);
  await expect(text).toHaveAttribute("data-underline", "joined");
  await page.mouse.move(2, 300);
  await page.clock.runFor(50);
  await expect(text).toHaveAttribute("data-underline", "idle");
  for (const control of [primary, text, nav]) await expect(control).toHaveCSS("cursor", "pointer");

  await primary.click({ position: { x: 20, y: 10 } });
  const bursts = () => page.evaluate(() => (window as Window & { bursts?: unknown[] }).bursts);
  expect(await bursts()).toHaveLength(1);
  await primary.press("Enter");
  expect(await bursts()).toHaveLength(2);
  expect(await page.evaluate(() => (window as Window & { shifts?: unknown[] }).shifts)).toEqual([]);
});

test("scroll enters each text effect once", async ({ page }, info) => {
  await boot(page);
  const slice = page.getByRole("heading", { name: copy.slice });
  const word = page.locator("[data-word]");
  const wordBlock = word.first().locator("..");

  await scrollToViewport(slice, 0.81);
  await page.clock.runFor(52);
  await expect(slice).toHaveAttribute("data-slice", "moving");
  await capture(page, info, "slice-01-entry", [slice]);
  await page.clock.runFor(130);
  await capture(page, info, "slice-02-resolving", [slice]);
  await page.clock.runFor(520);
  await expect(slice).not.toHaveAttribute("data-slice", "moving");
  await capture(page, info, "slice-03-settled", [slice]);

  await scrollToViewport(wordBlock, 0.84);
  await page.clock.runFor(128);
  expect(Number(await word.first().evaluate((node) => getComputedStyle(node).opacity))).toBeGreaterThan(0.2);
  await expect(word.last()).toHaveCSS("opacity", "0.2");
  await capture(page, info, "words-01-entry", [wordBlock]);
  await scrollToViewport(wordBlock, 0.64);
  await page.clock.runFor(90);
  await expect(word.first()).toHaveCSS("opacity", "1");
  expect(Number(await word.last().evaluate((node) => getComputedStyle(node).opacity))).toBeLessThan(1);
  await capture(page, info, "words-02-middle", [wordBlock]);
  await scrollToViewport(wordBlock, 0.24);
  await page.clock.runFor(300);
  await expect(word.last()).toHaveCSS("opacity", "1");
  await capture(page, info, "words-03-settled", [wordBlock]);
  await capture(page, info, "hud-03-progress");

  const replay = page.getByRole("button", { name: copy.replay });
  const decrypt = page.locator("[data-decrypt-label]");
  await replay.scrollIntoViewIfNeeded();
  if (info.project.name === "390") await replay.tap();
  else await replay.click();
  await page.clock.runFor(72);
  await expect(decrypt).not.toHaveText(copy.decrypted);
  await capture(page, info, "decrypt-01-scramble", [decrypt, replay]);
  await page.clock.runFor(228);
  await expect(decrypt).toHaveText(copy.decrypted);
  await capture(page, info, "decrypt-02-settled", [decrypt, replay]);

  const drift = page.getByRole("heading", { name: copy.drift });
  const glyph = drift.locator("span");
  await scrollToViewport(drift, 0.73);
  await page.clock.runFor(76);
  await expect(glyph).toHaveAttribute("data-drift", "true");
  await capture(page, info, "drift-01-shifted", [drift]);
  await page.clock.runFor(255);
  await expect(glyph).not.toHaveAttribute("data-drift", "true");
  await capture(page, info, "drift-02-settled", [drift]);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.clock.runFor(100);
  await scrollToViewport(drift, 0.73);
  await page.clock.runFor(100);
  await expect(glyph).not.toHaveAttribute("data-drift", "true");
});

test("Lenis wheel and anchor scrolling share a velocity signal with ScrollTrigger", async ({ page, isMobile }) => {
  test.skip(isMobile, "Touch uses the native scroller.");
  await page.addInitScript(() => {
    window.addEventListener("anchor:arrive", (event) => {
      document.documentElement.dataset.testAnchor = (event as CustomEvent<HTMLElement>).detail.id;
    });
  });
  await boot(page);
  const action = page.getByRole("link", { name: copy.scrollToMotion });
  const velocity = page.locator("[data-scroll-velocity] > span");
  await page.mouse.move(20, 280);
  await page.mouse.wheel(0, 420);
  await page.clock.runFor(100);
  const firstScroll = await page.evaluate(() => scrollY);
  expect(firstScroll).toBeGreaterThan(0);
  expect(firstScroll).toBeLessThan(420);
  await expect(velocity).not.toHaveText("0");
  await page.clock.runFor(1600);
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(420, 0);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.clock.runFor(100);
  await action.click();
  await page.clock.runFor(380);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.querySelector("#motion")!.getBoundingClientRect().top)).toBeGreaterThan(150);
  // Advance the virtual clock until Lenis completes, then run the HUD cue.
  await expect.poll(async () => {
    await page.clock.runFor(180);
    return page.locator("html").getAttribute("data-test-anchor");
  }, { timeout: 15_000 }).toBe("motion");
  await page.clock.runFor(320);
  await expect(page.locator("#motion")).toBeFocused();
});

test("keyboard focus is visible, and reduced motion retains static controls and text", async ({ page, isMobile }, info) => {
  test.skip(isMobile, "Keyboard and hover evidence uses a desktop browser.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page);
  const primary = page.getByRole("button", { name: siteCopy.button });
  await page.keyboard.press("Tab");
  await expect(primary).toBeFocused();
  const visibleCorners = await primary.evaluate((node) => getComputedStyle(node.lastElementChild!).opacity);
  expect(visibleCorners).toBe("1");
  await capture(page, info, "keyboard-focus", [primary]);
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => (window as Window & { bursts?: unknown[] }).bursts)).toEqual([]);
  await capture(page, info, "reduced-01-static");
  await page.getByRole("link", { name: copy.scrollToMotion }).click();
  await page.clock.runFor(70);
  await expect(page.locator("[data-word]").first()).toHaveCSS("opacity", "1");
  await expect(page.getByRole("heading", { name: copy.slice })).not.toHaveAttribute("data-slice", "moving");
  await page.getByRole("button", { name: copy.replay }).click();
  await expect(page.locator("[data-decrypt-label]")).toHaveText(copy.decrypted);
  await capture(page, info, "reduced-02-motion");
});

test("small screens hide the HUD track", async ({ page, isMobile }, info) => {
  test.skip(!isMobile, "This check uses a coarse-pointer viewport.");
  await boot(page);
  await expect(page.locator("[data-hud-track]")).toBeHidden();
  await capture(page, info, "touch");
});
