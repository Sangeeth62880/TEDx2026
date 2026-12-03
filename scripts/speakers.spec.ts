import { enterExperience } from "./intro";
import { expect, test, type Page } from "@playwright/test";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_SPEAKERS_DIR ?? "test-results/speakers";
const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";

async function skipIntro(page: Page) {
  await enterExperience(page);
  await expect(page.locator(".calibration")).toHaveCount(0);
}

test("T3 and live redacted subjects", async ({ page }, info) => {
  const dir = join(output, "live", info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto(production ? "/?speakers=mock" : "/?speakers=redacted");
  await skipIntro(page);
  await page.mouse.move(2, 2);
  const speakers = page.locator("#speakers");
  await expect(speakers.getByRole("listitem")).toHaveCount(6);
  await expect(speakers.getByText(siteCopy.lineupStatus)).toBeVisible();
  await expect(page.getByText("MOCK SPEAKER", { exact: false })).toHaveCount(0);
  const transition = async (ratio: number) => speakers.evaluate((node, fraction) => {
    window.scrollTo(0, scrollY + node.getBoundingClientRect().top - innerHeight * fraction);
  }, ratio);
  for (const [stage, ratio] of [["entry", .92], ["collapse", .61], ["slices", .51], ["wipe", .31]] as const) {
    await transition(ratio);
    await page.waitForTimeout(130);
    if (stage === "slices") {
      const frame = page.locator('#journey [data-frame="2026"]');
      await expect(frame).toHaveCSS("clip-path", /^polygon/);
      const wipe = Number(await speakers.evaluate(node => node.style.getPropertyValue("--wipe")));
      expect(wipe).toBeGreaterThan(0);
      expect(wipe).toBeLessThan(1);
    }
    await page.screenshot({ path: join(dir, `t3-${stage}.jpg`) });
  }
  await transition(0);
  await expect.poll(() => speakers.evaluate(node => node.style.getPropertyValue("--wipe"))).toBe("1");
  await page.screenshot({ path: join(dir, "redacted.jpg") });
  if (info.project.name === "390") return;
  const block = speakers.locator('span[aria-hidden="true"]').first();
  const locked = await block.textContent();
  expect(locked).toBe("█".repeat(12));
  await block.hover();
  await expect(block).toHaveAttribute("data-scrambling", "");
  expect(await block.textContent()).not.toBe(locked);
  await page.screenshot({ path: join(dir, "scrambling.jpg") });
  await expect(block).toHaveText(locked!);
  await page.screenshot({ path: join(dir, "settled.jpg") });
});

test("mock previews, subject navigation, and mobile modal", async ({ page }, info) => {
  test.skip(production, "The mock lineup is development-only.");
  const dir = join(output, "mock", info.project.name);
  await mkdir(dir, { recursive: true });
  await page.goto("/");
  await skipIntro(page);
  const speakers = page.locator("#speakers");
  await expect(speakers.getByRole("button", { name: /MOCK SPEAKER/ })).toHaveCount(6);
  const row = speakers.getByRole("button", { name: /MOCK SPEAKER 01/ });
  await speakers.evaluate(node => window.scrollTo(0, scrollY + node.getBoundingClientRect().top));
  await expect.poll(() => speakers.evaluate(node => node.style.getPropertyValue("--wipe"))).toBe("1");
  await page.screenshot({ path: join(dir, "index.jpg") });
  if (info.project.name !== "390") {
    await page.evaluate(() => {
      const frames: { progress: number; url: string }[] = [];
      Object.assign(window, { subjectFrames: frames });
      const observer = new MutationObserver(records => {
        const node = records.find(record => record.attributeName === "data-resolve")?.target as HTMLElement | undefined;
        if (!node?.hasAttribute("data-gl")) return;
        const progress = Number(node.dataset.resolve);
        const phase = progress === 1 ? 2 : progress >= .3 ? 1 : 0;
        if (phase === frames.length || progress === 1) {
          frames.push({ progress, url: node.querySelector("canvas")!.toDataURL() });
        }
        if (progress === 1) observer.disconnect();
      });
      observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-resolve"] });
    });
    await row.hover();
    const preview = page.locator("body > div[aria-hidden=true] [data-subject-portrait]");
    await expect(preview).toHaveAttribute("data-gl", "");
    await expect(preview).toHaveAttribute("data-resolve", "1.000");
    const frames = await page.evaluate(() =>
      (window as Window & { subjectFrames?: { progress: number; url: string }[] }).subjectFrames!);
    expect(frames).toHaveLength(3);
    expect(new Set(frames.map(frame => frame.url)).size).toBe(3);
    for (const [index, frame] of frames.entries()) {
      await writeFile(join(dir, `resolve-${index}.png`), Buffer.from(frame.url.split(",")[1], "base64"));
    }
    await page.screenshot({ path: join(dir, "preview-resolved.jpg") });
    await page.mouse.move(2, 2);
    await expect(preview).toHaveCount(0);
  } else {
    await expect(page.locator("[data-subject-portrait]")).toHaveCount(0);
  }
  await row.click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByRole("heading")).toHaveText("MOCK SPEAKER 01");
  await expect(page).toHaveURL(/#subject-mock-01$/);
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await expect(modal.locator("[data-subject-portrait]")).toHaveAttribute("data-resolve", "1.000");
  await page.screenshot({ path: join(dir, "subject-view.jpg") });
  await page.keyboard.press("Tab");
  await expect(modal.getByRole("link")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(modal.getByRole("button")).toBeFocused();
  await modal.getByRole("link", { name: /Next subject/ }).click();
  await expect(modal.getByRole("heading")).toHaveText("MOCK SPEAKER 02");
  await expect(page).toHaveURL(/#subject-mock-02$/);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(row).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
  await page.evaluate(() => { location.hash = "subject-mock-03"; });
  await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("MOCK SPEAKER 03");
  const direct = await page.context().newPage();
  await direct.goto("/?speakers=mock#subject-mock-03");
  await expect(direct).toHaveURL(/#subject-mock-03$/);
  await expect(direct.getByRole("dialog").getByRole("heading")).toHaveText("MOCK SPEAKER 03", { timeout: 12_000 });
  await direct.close();
});

test("portrait falls back to an image and reduced motion leaves the index readable", async ({ page }, info) => {
  test.skip(production || info.project.name !== "1440", "The fallbacks use the development fixture at one desktop width.");
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: object) {
      if (type === "webgl2" && this.closest("[data-subject-portrait]")) return null;
      return Reflect.apply(getContext, this, [type, options]);
    } as typeof getContext;
  });
  await page.goto("/?speakers=mock");
  await skipIntro(page);
  const speakers = page.locator("#speakers");
  await speakers.evaluate(node => window.scrollTo(0, scrollY + node.getBoundingClientRect().top));
  const row = speakers.getByRole("button", { name: /MOCK SPEAKER 01/ });
  await row.hover();
  const preview = page.locator("[data-subject-portrait]");
  await expect(preview).toHaveAttribute("data-resolve", "1.000");
  await expect(preview).not.toHaveAttribute("data-gl", "");
  await expect(preview.locator("img")).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(preview).toHaveCount(0);
  await row.click();
  const modal = page.getByRole("dialog");
  await expect(modal.locator("img")).toHaveCSS("opacity", "1");
  await expect(modal).toHaveCSS("animation-name", "none");
});


test("production bundles exclude the mock roster", async ({}, info) => {
  test.skip(!production || info.project.name !== "1440", "Check the production artifacts once.");
  for (const directory of [".next/server", ".next/static"]) {
    const entries = await readdir(directory, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(js|map)$/.test(entry.name)) continue;
      const file = join(entry.parentPath, entry.name);
      expect(await readFile(file, "utf8"), file).not.toMatch(/MOCK SPEAKER|MOCK ORGANISATION|MOCK biography/);
    }
  }
});
