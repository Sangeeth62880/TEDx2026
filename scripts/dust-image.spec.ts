import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { enterExperience } from "./intro";

const output = process.env.TEDX_DUST_DIR ?? "test-results/dust-image";

test("About plates follow scroll and use one shared pass per visible photo", async ({ page }, info) => {
  const mobile = info.project.name === "390";
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/?perf&quality=high");
  await enterExperience(page);
  const about = page.locator("#about");
  const plate = about.locator("[data-about-plate]:visible").first();
  const media = plate.locator("[data-dust-image]");
  const dims = await about.evaluate(node => ({
    top: node.getBoundingClientRect().top + scrollY,
    distance: (node as HTMLElement).offsetHeight - node.firstElementChild!.clientHeight,
    sticky: getComputedStyle(node.firstElementChild!).position,
  }));
  const go = (y: number) => page.evaluate(y => window.scrollTo(0, y), y);
  await go(dims.top + 20);
  await expect(media).toHaveAttribute("data-dust-painted", "");
  await expect(about.locator("canvas")).toHaveCount(0);
  await expect(page.locator("body > canvas[data-media-painted]")).toHaveCount(1);
  await expect(media.locator("img").first()).toHaveJSProperty("complete", true);
  const source = await media.locator("img").first().evaluate((image: HTMLImageElement) => image.currentSrc);
  expect(source).toMatch(mobile ? /-640\.avif$/ : /-1280\.avif$/);

  if (mobile) {
    expect(dims.sticky).toBe("static");
    await page.keyboard.press("p");
    const plates = about.locator("[data-about-plate]:visible");
    await expect(plates).toHaveCount(6);
    await page.screenshot({ path: join(dir, "layout.png") });
    await plates.nth(1).scrollIntoViewIfNeeded();
    await expect(plates.nth(1).locator("[data-dust-image]")).toHaveAttribute("data-dust-painted", "");
    await expect(plates.nth(1)).not.toHaveAttribute("data-plate-travel", "");
    await page.screenshot({ path: join(dir, "advance.png") });
    await plates.nth(1).evaluate(node => {
      const start = new Touch({ identifier: 1, target: node, clientX: 240, clientY: 400 });
      const end = new Touch({ identifier: 1, target: node, clientX: 130, clientY: 402 });
      node.dispatchEvent(new TouchEvent("touchstart", { touches: [start], bubbles: true }));
      node.dispatchEvent(new TouchEvent("touchend", { changedTouches: [end], bubbles: true }));
    });
    await expect(plates.nth(1).locator('[data-dust-image] [data-dust-dom="b"] img')).toHaveAttribute("alt", /TRANSCENDENCE/);
  } else {
    expect(dims.sticky).toBe("sticky");
    expect(dims.distance / page.viewportSize()!.height).toBeCloseTo(6, 1);
    const facts = await about.locator("ul").boundingBox();
    const hud = await page.locator("[data-hud-section]").boundingBox();
    expect(facts!.y + facts!.height).toBeLessThan(hud!.y);
    const beat = dims.distance / 6;
    const progress = [0, .2, .4, .6, .8, 1];
    for (const p of progress) {
      await go(dims.top + beat * (.58 + .39 * p) + (p === 1 ? 3 : 0));
      await expect.poll(async () => {
        return Number(await plate.getAttribute("data-plate-progress"));
      }).toBeCloseTo(p, 2);
      await expect(plate).toHaveAttribute("data-plate-to", "1");
      if (p > 0 && p < 1) await expect(plate).toHaveAttribute("data-plate-travel", "");
      await expect(media).toHaveAttribute("data-dust-painted", "");
      await page.screenshot({ path: join(dir, `transition-${p}.png`) });
    }

    const box = (await plate.boundingBox())!;
    await page.mouse.move(box.x + box.width * .53, box.y + box.height * .47);
    await page.waitForTimeout(400);
    const inside = await page.screenshot({ path: join(dir, "lens-inside.png") });
    await page.mouse.move(80, box.y + 15);
    await page.waitForTimeout(400);
    const outside = await page.screenshot({ path: join(dir, "lens-outside.png") });
    const pixelRect = { left: Math.round(box.x + box.width * .53) - 35, top: Math.round(box.y + box.height * .47) - 35, width: 70, height: 70 };
    const [observed, resting] = await Promise.all([inside, outside].map(image => sharp(image).extract(pixelRect).removeAlpha().raw().toBuffer()));
    const changed = observed.reduce((count, value, i) => count + Number(Math.abs(value - resting[i]) > 12), 0);
    expect(changed).toBeGreaterThan(800);
    await expect(about.locator("figcaption:visible").getByText("02 / 06").filter({ visible: true })).toBeVisible();
    const perf = page.locator("[data-perf-overlay]");
    await expect(perf).toHaveText(/2 draws \(1 media\)/);
    await page.waitForTimeout(5200);
    await writeFile(join(dir, "perf.txt"), (await perf.textContent())! + "\n");
  }
  await expect(page.locator("main")).not.toContainText("TODO:");
});

test("reduced motion offers a native photo and explicit controls", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const about = page.locator("#about");
  const plate = about.locator("[data-about-plate]:visible");
  await plate.scrollIntoViewIfNeeded();
  await expect(plate).toHaveCount(1);
  await expect(plate.locator("[data-dust-image]")).toHaveAttribute("data-dust-crossfade", "");
  await expect(plate.locator("[data-dust-painted]")).toHaveCount(0);
  await expect(about.locator("figcaption:visible").getByText("01 / 06").filter({ visible: true })).toBeVisible();
  await about.getByRole("button", { name: "NEXT" }).click();
  await expect(about.locator("figcaption:visible").getByText("02 / 06").filter({ visible: true })).toBeVisible();
  await expect(plate.locator('[data-dust-dom="b"] img')).toHaveCSS("visibility", "visible");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(output, info.project.name, "reduced.png") });
});


test("unsupported WebGL leaves the native photograph visible", async ({ page }, info) => {
  test.skip(info.project.name !== "1440");
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind.startsWith("webgl")) return null;
      return Reflect.apply(getContext, this, [kind, ...args]);
    } as typeof getContext;
  });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 10000 });
  const media = page.locator('[data-about-plate="desktop"] [data-dust-image]');
  await media.scrollIntoViewIfNeeded();
  await expect(media).toHaveAttribute("data-dust-fallback", "");
  await expect(media.locator("img").first()).toBeVisible();
  await expect(media.locator("img").first()).toHaveJSProperty("complete", true);
  await expect(page.locator("canvas[data-media-painted]")).toHaveCount(0);
});
