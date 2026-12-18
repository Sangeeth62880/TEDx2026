import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";
import { content, globalCopy, labCopy } from "../src/content/content";

const outputDir = process.env.TEDX_SHOTS_DIR ?? "test-results/shots";

async function settle(page: Page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    document.body.getBoundingClientRect();
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).filter(image => image.loading !== "lazy" || image.complete)
      .map(image => image.decode()));
  });
}

const routes = [
  { name: "home", url: "/", heading: content.event.title },
  { name: "type", url: "/lab/type", heading: labCopy.typeTitle },
  { name: "global", url: "/lab/global", heading: globalCopy.title },
  { name: "tokens", url: "/lab/tokens", heading: labCopy.tokensTitle },
];

for (const { name, url, heading } of routes) {
  test(`@shots ${name}`, async ({ page }, info) => {
    if (name === "home") await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url);
    if (name === "home") await expect(page.locator("canvas[data-hero-ready]")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await settle(page);
    if (name === "home") await expect(page.locator(".calibration")).toHaveCount(0);
    await page.screenshot({
      path: join(outputDir, `${name}-${info.project.name}.jpg`),
      quality: 88,
      fullPage: name !== "global" && name !== "home",
    });
  });
}

test("@shots all 24 type combinations", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "All pairings are captured at the reference viewport.");
  test.setTimeout(120_000);
  await page.goto("/lab/type");

  const { display, body, mono } = labCopy;
  const displayPicker = page.getByLabel(display, { exact: true });
  const bodyPicker = page.getByLabel(body, { exact: true });
  const monoPicker = page.getByLabel(mono, { exact: true });

  for (const displayIndex of [0, 1, 2, 3]) {
    const displayName = await displayPicker.selectOption({ index: displayIndex });
    for (const bodyIndex of [0, 1, 2]) {
      const bodyName = await bodyPicker.selectOption({ index: bodyIndex });
      for (const monoIndex of [0, 1]) {
        const monoName = await monoPicker.selectOption({ index: monoIndex });
        const choice = [displayName[0], bodyName[0], monoName[0]].join("-");
        await settle(page);
        await page.screenshot({ path: join(outputDir, "matrix", `${choice}.jpg`), quality: 88, fullPage: true });
      }
    }
  }
});

test("@shots width-axis comparison", async ({ page }, info) => {
  await page.goto("/lab/type");
  await settle(page);
  await page.getByRole("button", { name: labCopy.widthTest }).click();
  await page.mouse.move(0, 0);
  await expect(page.locator("#specimen-heading")).toHaveCSS("font-variation-settings", '"wdth" 124');
  await page.screenshot({
    path: join(outputDir, `type-width-${info.project.name}.jpg`),
    quality: 88,
    fullPage: true,
  });
});

test("@shots Bricolage width axis", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "The second width axis uses the reference viewport.");
  await page.goto("/lab/type");
  await page.getByLabel(labCopy.display, { exact: true }).selectOption("bricolage");
  await settle(page);
  await page.screenshot({ path: join(outputDir, "type-bricolage-rest-1440.jpg"), quality: 88, fullPage: true });
  await page.getByRole("button", { name: labCopy.widthTest }).click();
  await page.mouse.move(0, 0);
  await expect(page.locator("#specimen-heading")).toHaveCSS("font-variation-settings", '"wdth" 100');
  await page.screenshot({ path: join(outputDir, "type-bricolage-width-1440.jpg"), quality: 88, fullPage: true });
});
