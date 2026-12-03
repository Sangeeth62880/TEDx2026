import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_ABOUT_DIR ?? "test-results/about";

async function go(page: Page, y: number) {
  await page.evaluate(y => window.scrollTo(0, y), y);
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

test("T1 and T2 retain the shared canvas from figure to lattice to ruler", async ({ page }, info) => {
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await page.getByRole("button", { name: siteCopy.skip }).click();
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  const hudLabel = page.locator("[data-hud-section] span").last();
  await hudLabel.evaluate(node => {
    const samples: string[] = [];
    new MutationObserver(() => {
      const value = node.textContent ?? "";
      samples.push(value);
      node.dataset.samples = JSON.stringify(samples);
    }).observe(node, { childList: true });
  });
  const hero = await page.locator("#hero").boundingBox();
  const about = await page.locator("#about").boundingBox();
  const height = page.viewportSize()!.height;
  for (const percent of [0, 25, 50, 75, 100]) {
    await go(page, hero!.y + hero!.height * percent / 100);
    await page.screenshot({ path: join(dir, `t1-${percent}.png`) });
  }
  await go(page, about!.y);
  await expect(page.locator("[data-hud-section]")).toHaveText(/02 \/ BASELINE/);
  const words = page.locator("#about [data-word]");
  await expect(words.last()).toHaveCSS("opacity", "1");
  for (const percent of [0, 50, 100]) {
    await go(page, about!.y + about!.height - height * (.68 - .54 * percent / 100));
    await page.screenshot({ path: join(dir, `t2-${percent}.png`) });
    if (percent === 50) {
      const alphas = await words.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).opacity));
      expect(new Set(alphas).size).toBeGreaterThan(1);
      expect(alphas.every(alpha => ["0", "0.25", "0.5", "0.75", "1"].includes(alpha))).toBe(true);
    }
  }
  await expect(words.last()).toHaveCSS("opacity", "0");
  const samples = JSON.parse(await hudLabel.getAttribute("data-samples") ?? "[]") as string[];
  expect(samples.some(text => text.length === 8 && text !== siteCopy.baselineName)).toBe(true);
  await writeFile(join(dir, "hud.json"), JSON.stringify(samples, null, 2) + "\n");
  await expect(page.locator("main canvas[data-hero-ready]")).toHaveCount(1);
  await go(page, about!.y);
  await expect(words.last()).toHaveCSS("opacity", "1");
});

test("observer steadies nearby crosses and discovers the displaced mark", async ({ page }, info) => {
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await page.getByRole("button", { name: siteCopy.skip }).click();
  await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
  await go(page, (await page.locator("#about").boundingBox())!.y);
  const button = page.getByRole("button", { name: siteCopy.baselineAnomaly });
  const field = (await page.locator("#baseline-field").boundingBox())!;
  const position = (u: number, v: number) => ({ x: Math.round(field.x + u * field.width), y: Math.round(field.y + v * field.height) });
  if (info.project.name === "390") {
    const hit = (await button.boundingBox())!;
    await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await button.tap();
  } else {
    function region(u: number, v: number) {
      const { x, y } = position(u, v);
      return { left: x - 26, top: y - 26, width: 52, height: 52 };
    }
    const near = region(.2, .22), far = region(.2, .8);
    async function changed(a: Buffer, b: Buffer, crop: ReturnType<typeof region>) {
      const [first, second] = await Promise.all([a, b].map(image => sharp(image).extract(crop).greyscale().raw().toBuffer()));
      return first.reduce((n, v, i) => n + Number(Math.abs(v - second[i]) > 8), 0);
    }
    const { x, y } = position(.2, .22);
    await page.mouse.move(x, y);
    await page.waitForTimeout(850);
    const first = await page.screenshot({ path: join(dir, "observer-left.png") });
    await page.waitForTimeout(650);
    const second = await page.screenshot({ path: join(dir, "observer-left-later.png") });
    const pixels = { near: await changed(first, second, near), far: await changed(first, second, far) };
    await writeFile(join(dir, "observer.json"), JSON.stringify(pixels, null, 2) + "\n");
    expect(pixels.near).toBeLessThan(12);
    expect(pixels.far).toBeGreaterThan(28);
    for (const [label, u, v] of [["center", .49, .52], ["right", .83, .77]] as const) {
      const { x, y } = position(u, v);
      await page.mouse.move(x, y);
      await page.waitForTimeout(750);
      await page.screenshot({ path: join(dir, `observer-${label}.png`) });
    }
    const hit = (await button.boundingBox())!;
    await page.mouse.move(hit.x + hit.width / 2 - 17, hit.y + hit.height / 2);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
  }
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status").filter({ hasText: siteCopy.anomalyFound })).toHaveCount(1);
  await expect(page.getByText(siteCopy.foundCount)).toBeVisible();
  await page.screenshot({ path: join(dir, "anomaly-found.png") });
  await page.mouse.move(5, 5);
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

test("reduced motion keeps static marks, readable words and keyboard discovery", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0);
  await go(page, (await page.locator("#about").boundingBox())!.y);
  await expect(page.locator("#baseline-field svg:visible")).toHaveCount(1);
  await expect(page.locator("#about [data-word]").first()).toHaveCSS("opacity", "1");
  const button = page.getByRole("button", { name: siteCopy.baselineAnomaly });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: join(output, info.project.name, "reduced-about.png") });
});
