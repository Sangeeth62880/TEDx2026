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

async function erosionCells(mask: Locator, middle: number) {
  const path = await mask.evaluate((element) => (element as HTMLElement).style.clipPath);
  const cells = [...path.matchAll(/M\s*(\d+)[,\s]+(\d+)/gu)];
  return {
    left: cells.filter((cell) => Number(cell[1]) < middle).length,
    right: cells.filter((cell) => Number(cell[1]) >= middle).length,
  };
}

async function cursorBounds(lock: Locator) {
  return lock.evaluate((node) => {
    const topLeft = node.children[0].getBoundingClientRect();
    const bottomRight = node.children[2].getBoundingClientRect();
    return { x: topLeft.x, y: topLeft.y, width: bottomRight.right - topLeft.x, height: bottomRight.bottom - topLeft.y };
  });
}

async function scrollToViewport(locator: Locator, fraction: number) {
  await locator.evaluate((node, value) => {
    const y = scrollY + node.getBoundingClientRect().top - innerHeight * value;
    window.scrollTo({ top: y, behavior: "instant" });
    window.dispatchEvent(new Event("scroll"));
  }, fraction);
}

test("primary erodes from both entry sides, reverses and dispatches one press burst", async ({ page, isMobile }, info) => {
  test.skip(isMobile, "Erosion is a fine-pointer interaction.");
  await boot(page);
  const button = page.getByRole("button", { name: siteCopy.button });
  const mask = button.locator("[data-erosion-mask]");
  const box = (await button.boundingBox())!;
  const centre = box.y + box.height / 2;
  const proof = [button];

  await page.mouse.move(box.x - 10, centre);
  await capture(page, info, "erode-00-rest", proof);
  await page.mouse.move(box.x + 3, centre);
  await page.clock.runFor(82);
  const left = await erosionCells(mask, box.width / 2);
  expect(left.right).toBeGreaterThan(left.left + 15);
  await capture(page, info, "erode-left-01", proof);
  await page.clock.runFor(78);
  await capture(page, info, "erode-left-02", proof);
  await page.clock.runFor(135);
  await expect(mask).toHaveCSS("clip-path", "inset(100%)");
  await capture(page, info, "erode-left-03", proof);

  await page.mouse.move(box.x - 15, centre);
  await page.clock.runFor(100);
  const reverse = await erosionCells(mask, box.width / 2);
  expect(reverse.left + reverse.right).toBeGreaterThan(0);
  await capture(page, info, "erode-return-01", proof);
  await page.clock.runFor(190);
  await expect(mask).toHaveCSS("clip-path", "none");

  await page.mouse.move(box.x + box.width + 15, centre);
  await page.mouse.move(box.x + box.width - 3, centre);
  await page.clock.runFor(82);
  const right = await erosionCells(mask, box.width / 2);
  expect(right.left).toBeGreaterThan(right.right + 15);
  await capture(page, info, "erode-right-01", proof);
  await page.clock.runFor(78);
  await capture(page, info, "erode-right-02", proof);
  await page.clock.runFor(125);
  await expect(mask).toHaveCSS("clip-path", "inset(100%)");
  expect(await button.boundingBox()).toEqual(box);

  const point = { x: Math.round(box.x + box.width / 2), y: Math.round(centre) };
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  const result = await button.evaluate((node) => {
    const animations = node.getAnimations({ subtree: true });
    const press = animations.find((animation) => animation.effect?.getTiming().duration === 80);
    if (!press) return undefined;
    press.pause();
    press.currentTime = 40;
    return { duration: press.effect?.getTiming().duration, easing: press.effect?.getTiming().easing };
  });
  expect(result).toEqual({ duration: 80, easing: "steps(1)" });
  await capture(page, info, "erode-press", proof);
  await page.mouse.up();
  expect(await page.evaluate(() => (window as Window & { bursts?: unknown[] }).bursts)).toEqual([point]);
  await page.clock.runFor(100);
  expect(await page.evaluate(() => (window as Window & { shifts?: unknown[] }).shifts)).toEqual([]);
});

test("link slices, nav scrambles and cursor locks the link and media bounds", async ({ page, isMobile }, info) => {
  test.skip(isMobile, "Cursor and link shift are fine-pointer interactions.");
  await boot(page);
  await page.evaluate(() => { ((window as Window & { shifts?: unknown[] }).shifts ?? []).length = 0; });
  const text = page.getByRole("link", { name: copy.scrollToMotion });
  const nav = page.getByRole("link", { name: copy.sections.motion.name, exact: true });
  const resolved = copy.sections.motion.name.toUpperCase();
  const lock = page.locator("[data-cursor-lock]");
  const crosshair = page.locator("[data-cursor-crosshair]");
  const media = page.locator('[data-cursor="media"]');
  const box = (await text.boundingBox())!;

  await page.mouse.move(box.x + 2, box.y - 12);
  await page.clock.runFor(25);
  await expect(crosshair).toBeVisible();
  await expect(crosshair).toHaveCSS("width", "9px");
  await capture(page, info, "link-00-dashed", [text]);
  await page.mouse.move(box.x + 8, box.y + box.height / 2);
  await page.clock.runFor(48);
  await expect(text).toHaveAttribute("data-underline", "shift");
  await capture(page, info, "link-01-slice", [text]);
  await page.clock.runFor(80);
  await expect(text).toHaveAttribute("data-underline", "joined");
  await capture(page, info, "link-02-joined", [text]);
  await page.clock.runFor(260);
  await expect(lock).toHaveAttribute("data-lock", "link");
  expect((await cursorBounds(lock)).width).toBeCloseTo(box.width, 0);
  await capture(page, info, "link-03-locked", [text]);

  const navBox = (await nav.boundingBox())!;
  await page.mouse.move(navBox.x + navBox.width / 2, navBox.y + navBox.height / 2);
  await page.clock.runFor(50);
  await expect(nav.locator("[data-nav-label]")).not.toHaveText(resolved);
  expect(await nav.boundingBox()).toEqual(navBox);
  await capture(page, info, "nav-01-scramble", [nav]);
  await page.clock.runFor(85);
  await expect(nav.locator("[data-nav-label]")).not.toHaveText(resolved);
  await capture(page, info, "nav-02-resolving", [nav]);
  await page.clock.runFor(140);
  await expect(nav.locator("[data-nav-label]")).toHaveText(resolved);
  await capture(page, info, "nav-03-settled", [nav]);
  await expect(page.getByRole("link", { name: copy.sections.baseline.name, exact: true })).toHaveAttribute("aria-current", "location");

  const region = (await media.boundingBox())!;
  await page.mouse.move(region.x - 20, region.y + region.height / 2);
  await page.clock.runFor(40);
  await capture(page, info, "cursor-00-crosshair", [media]);
  await page.mouse.move(region.x + region.width / 2, region.y + region.height / 2);
  await page.clock.runFor(75);
  await expect(lock).toHaveAttribute("data-lock", "media");
  await capture(page, info, "cursor-01-locking", [media]);
  await page.clock.runFor(340);
  const bounds = await cursorBounds(lock);
  expect(bounds.x).toBeCloseTo(region.x, 0);
  expect(bounds.y).toBeCloseTo(region.y, 0);
  expect(bounds.width).toBeCloseTo(region.width, 0);
  expect(bounds.height).toBeCloseTo(region.height, 0);
  await expect(lock).toContainText(copy.resolve);
  await capture(page, info, "cursor-02-locked", [media]);

  const dust = page.locator("[data-cursor-dust]");
  const alphaPixels = () => dust.evaluate((node) => {
    const canvas = node as HTMLCanvasElement;
    return canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value > 0);
  });
  for (let step = 0; step < 12; step++) {
    await page.mouse.move(200 + step * 50, 570);
    await page.clock.runFor(25);
  }
  expect(await alphaPixels()).toBe(true);
  await capture(page, info, "cursor-03-dust");
  await page.clock.runFor(1150);
  expect(await alphaPixels()).toBe(false);
  await capture(page, info, "cursor-04-dust-settled");
  expect(await page.evaluate(() => (window as Window & { shifts?: unknown[] }).shifts)).toEqual([]);
});

test("scroll tracks HUD frames and enters each text effect once", async ({ page }, info) => {
  await boot(page);
  const slice = page.getByRole("heading", { name: copy.slice });
  const word = page.locator("[data-word]");
  const wordBlock = word.first().locator("..");
  const readout = page.locator("[data-hud-section]");
  const frame = page.locator("[data-hud-frame] span");
  await expect(readout).toHaveText("02 / BASELINE");

  await scrollToViewport(slice, 0.81);
  await page.clock.runFor(52);
  await expect(slice).toHaveAttribute("data-slice", "moving");
  await capture(page, info, "slice-01-entry", [slice]);
  await page.clock.runFor(130);
  await capture(page, info, "slice-02-resolving", [slice]);
  await page.clock.runFor(520);
  await expect(slice).not.toHaveAttribute("data-slice", "moving");
  await capture(page, info, "slice-03-settled", [slice]);

  if (info.project.name !== "390") {
    await scrollToViewport(page.locator("#motion"), 0.47);
    await page.clock.runFor(62);
    await expect(readout).not.toHaveText("03 / MOTION");
    await capture(page, info, "hud-01-scramble", [readout]);
    await page.clock.runFor(240);
    await expect(readout).toHaveText("03 / MOTION");
    await capture(page, info, "hud-02-settled", [readout]);
  }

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
  await expect(readout).toHaveText("03 / MOTION");
  const digits = Number(await frame.textContent());
  expect(digits).toBeGreaterThan(0);
  expect(digits % 2).toBe(0);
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
  await expect(page.locator("[data-hud-section]")).toHaveText("03 / MOTION");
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
  await primary.hover();
  await page.clock.runFor(320);
  await expect(primary.locator("[data-erosion-mask]")).toHaveCSS("clip-path", "none");
  await expect(page.locator("[data-cursor-crosshair]")).toBeHidden();
  await expect(page.locator("[data-cursor-lock]")).toBeHidden();
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => (window as Window & { bursts?: unknown[] }).bursts)).toEqual([]);
  await capture(page, info, "reduced-01-static");
  await page.getByRole("link", { name: copy.scrollToMotion }).click();
  await page.clock.runFor(70);
  await expect(page.locator("[data-hud-section]")).toHaveText("03 / MOTION");
  await expect(page.locator("[data-hud-frame]")).toHaveText(/0000/);
  await expect(page.locator("[data-word]").first()).toHaveCSS("opacity", "1");
  await expect(page.getByRole("heading", { name: copy.slice })).not.toHaveAttribute("data-slice", "moving");
  await page.getByRole("button", { name: copy.replay }).click();
  await expect(page.locator("[data-decrypt-label]")).toHaveText(copy.decrypted);
  await capture(page, info, "reduced-02-motion");
});

test("touch holds the last tap and shows only the mobile section label", async ({ page, isMobile }, info) => {
  test.skip(!isMobile, "This check uses a coarse-pointer viewport.");
  await boot(page);
  const region = (await page.locator('[data-cursor="media"]').boundingBox())!;
  const x = Math.round(region.x + region.width / 2);
  const y = Math.round(region.y + region.height / 2);
  await page.touchscreen.tap(x, y);
  await page.clock.runFor(600);
  await expect(page.locator("[data-observer-readout] [data-x]")).toHaveText(String(x).padStart(4, "0"));
  await expect(page.locator("[data-observer-readout] [data-y]")).toHaveText(String(y).padStart(4, "0"));
  await expect(page.locator("[data-cursor-crosshair]")).toBeHidden();
  await expect(page.locator("[data-observer-readout]")).toHaveAttribute("data-u", (x / page.viewportSize()!.width).toFixed(3));
  await expect(page.locator("[data-observer-readout]")).toHaveAttribute("data-vx", "0.00");
  await expect(page.locator("[data-observer-readout]")).toHaveAttribute("data-vy", "0.00");
  await expect(page.locator("[data-hud-section]")).toBeVisible();
  await expect(page.locator("[data-hud-frame]")).toBeHidden();
  await expect(page.locator("[data-hud-track]")).toBeHidden();
  await capture(page, info, "touch");
});
