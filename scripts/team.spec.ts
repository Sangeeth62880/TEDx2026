import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";

const production = process.env.TEDX_PLAYWRIGHT_SERVER === "production";
const output = process.env.TEDX_TEAM_DIR ?? "test-results/team";

test("Team keeps its image and caption in reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#team img").first()).toHaveAccessibleName(/.+/);
  await expect(page.locator("#team figcaption").first()).toBeAttached();
  await expect(page.locator("#team canvas")).toHaveCount(0);
});

test("Team atlas, T4 and observer frames", async ({ page }, info) => {
  test.skip(production, "Populated roster fixture is development only.");
  test.setTimeout(180000);
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  const mobile = info.project.name === "390";
  for (const count of info.project.name === "1440" ? [12, 24, 40] : [40]) {
    await page.goto("/?speakers=redacted&team=" + count);
    const team = page.locator("#team");
    await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
    const canvas = team.locator("canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("data-atlas", new RegExp("x" + count + "$"));
    const atlas = (await canvas.getAttribute("data-atlas"))!.split("x").map(Number);
    expect(Math.max(atlas[0], atlas[1])).toBeLessThanOrEqual(4096);
    await expect(team.getByRole("img")).toHaveCount(count);
    await expect(team.getByRole("img").last()).toHaveAccessibleName("FIXTURE " + count);
    await writeFile(join(dir, `atlas-${count}.json`), JSON.stringify({ count, width: atlas[0], height: atlas[1], uploaded: atlas[2] }));
    if (count !== 40) continue;
    const place = (fraction: number) => team.locator("img").first().evaluate((img, f) => scrollTo(0, scrollY + img.getBoundingClientRect().top - innerHeight*f), fraction);
    await place(.75);
    await expect.poll(async () => Number(await canvas.getAttribute("data-entry"))).toBeCloseTo(.5, 1);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: join(dir, "mid-t4.jpg") });
    await place(.15);
    await expect(canvas).toHaveAttribute("data-entry", "1.000");
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(dir, "rest.jpg") });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(dir, "rest-later.jpg") });
    if (mobile) continue;
    const img = team.locator("img").nth(2);
    await img.hover();
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(dir, "centre.jpg") });
    const bounds = (await img.boundingBox())!;
    const clip = { x: Math.floor(bounds.x + bounds.width/2 - 32), y: Math.floor(bounds.y + bounds.height/2 - 32), width: 64, height: 64 };
    const focused = await page.screenshot({ clip });
    const dom = await page.screenshot({ clip, style: "#team canvas {visibility:hidden}" });
    const raw = async (data: Buffer) => sharp(data).greyscale().raw().toBuffer();
    const a = await raw(focused), b = await raw(dom);
    const error = a.reduce((sum, v, i) => sum + Math.abs(v-b[i]), 0) / a.length;
    expect(error).toBeLessThan(8);
    if (info.project.name === "1440") {
      const times = await page.evaluate(async () => {
        const samples: number[] = [];
        const rect = document.querySelectorAll("#team img")[2].getBoundingClientRect();
        for (let i = 0; i <= 120; i++) {
          window.dispatchEvent(new PointerEvent("pointermove", { isPrimary: true, pointerType: "mouse",
            clientX: rect.x + rect.width * (.5 + .45 * Math.sin(i / 16)), clientY: rect.y + rect.height * .5 }));
          samples.push(await new Promise<number>(requestAnimationFrame));
        }
        return samples.slice(1).map((time, i) => time - samples[i]);
      });
      await writeFile(join(dir, "timing.json"), JSON.stringify({ count, atlas, frames: times.length,
        focusMeanError: error, averageFps: 1000 * times.length / times.reduce((a,b) => a+b,0), medianMs: times.sort((a,b) => a-b)[60] }, null, 2));
    }
  }
});

test("A late atlas slot keeps its own crop and a failed portrait uses initials", async ({ page }, info) => {
  test.skip(production || info.project.name !== "1440", "Exercises the last row of the development fixture.");
  await page.route("**/ravi_portrait.webp?cell=38", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="white"/><rect x="300" width="200" height="400" fill="#888"/></svg>',
  }));
  await page.route("**/ravi_portrait.webp?cell=39", route => route.fulfill({ status: 404 }));
  await page.goto("/?team=40");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const images = page.locator("#team img");
  await expect(images.last()).toHaveAttribute("src", /^data:image\/svg/);
  expect(decodeURIComponent(await images.last().getAttribute("src") ?? "")).toContain(">F4</text>");
  await expect(page.locator("#team canvas")).toHaveAttribute("data-atlas", /x40$/);
  await images.nth(38).hover();
  await page.waitForTimeout(400);
  const r = (await images.nth(38).boundingBox())!;
  const crop = await page.screenshot({ clip: { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2), width: 4, height: 4 } });
  const pixel = await sharp(crop).raw().toBuffer();
  expect(pixel[0]).toBeGreaterThan(133);
  expect(pixel[0]).toBeLessThan(140);
});

test("The default Team preview follows the environment", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const parameters = production ? ["", "?team=12"] : ["", "?team=live"];
  for (const query of parameters) {
    await page.goto("/" + query);
    await expect(page.locator("#team img[alt^='FIXTURE ']")).toHaveCount(!production && !query ? 12 : 0);
  }
});
