import { enterExperience } from "./intro";
import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { content, siteCopy } from "../src/content/content";

const years = content.editions.map(edition => edition.year).sort();
const last = years.length - 1;

test("Journey ruler and contact sheet", async ({page},info) => {
  const dir = join(process.env.TEDX_JOURNEY_DIR ?? "test-results/journey",info.project.name);
  await mkdir(dir,{recursive:true});
  await page.goto("/?quality=high");
  await enterExperience(page);
  const journey = page.locator("#journey");
  const mobile = info.project.name==="390";
  expect(await journey.locator("[data-frame]").evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute("data-frame"))))).toEqual(years);
  expect(await journey.locator('[class*="tick"] > span:first-child').allTextContents()).toEqual(years.map(String));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
  const start = await journey.evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const height = page.viewportSize()!.height;
  await expect(journey.getByText("TBA")).toHaveCount(0);
  const ruler = journey.locator("#ruler-dock");
  for (const [index, year] of years.entries()) {
    const frame = journey.locator('[data-frame="'+year+'"]');
    if (mobile) await frame.evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-innerHeight*.15));
    else await page.evaluate(y=>window.scrollTo(0,y),start+Math.ceil(index*height/2));
    await expect(journey).toHaveAttribute("data-year",String(year));
    await page.waitForTimeout(380);
    await page.screenshot({path:join(dir,year+".jpg")});
    if (year === 2026) await expect(frame.getByRole("heading")).toHaveText("Genesis");
    if (!mobile) {
      const x = await ruler.evaluate((dock, i) => ({
        tick: dock.children[i].getBoundingClientRect().left,
        head: dock.querySelector("output")!.parentElement!.getBoundingClientRect().left,
      }), index);
      expect(Math.abs(x.head - x.tick)).toBeLessThan(1);
    }
    if (year===2022) {
      const view = frame.getByRole("button");
      await view.click();
      const sheet = page.getByRole("dialog");
      await expect(sheet).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(sheet.getByRole("button")).toBeFocused();
      await expect(page.locator("html")).toHaveCSS("overflow","hidden");
      await page.waitForTimeout(500);
      await page.screenshot({path:join(dir,"contact-sheet.jpg")});
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await expect(view).toBeFocused();
      await page.screenshot({path:join(dir,"closed.jpg")});
    }
  }
  if (mobile) return;
  await page.evaluate(y=>window.scrollTo(0,y),start+height*years.indexOf(2022)/2);
  await page.waitForTimeout(800);
  const tile = journey.locator('[data-frame="2022"] [data-archive-photo]');
  await page.evaluate(()=>window.scrollBy(0,85));
  const fast = await tile.locator("[data-archive-smear]").evaluate(async node=>{
    const el = node as HTMLCanvasElement;
    const deadline=performance.now()+2000;
    while(el.hidden && performance.now()<deadline) await new Promise(requestAnimationFrame);
    return el.hidden ? null : el.toDataURL();
  });
  expect(fast).toBeTruthy();
  await writeFile(join(dir,"fast.png"),Buffer.from(fast!.split(",")[1],"base64"));
  await expect(tile.locator("[data-archive-smear]")).toBeHidden();
  const rest = await tile.evaluate(el => {
    const image = el.querySelector("img")!;
    const smear = el.querySelector<HTMLCanvasElement>("[data-archive-smear]")!;
    const copy = document.createElement("canvas");
    copy.width = smear.width;
    copy.height = smear.height;
    const scale = Math.max(copy.width / image.naturalWidth, copy.height / image.naturalHeight);
    const width = scale * image.naturalWidth;
    const height = scale * image.naturalHeight;
    copy.getContext("2d")!.drawImage(image, (copy.width - width) / 2, (copy.height - height) / 2, width, height);
    return copy.toDataURL();
  });
  expect(rest).not.toBe(fast);
  await writeFile(join(dir,"rest.png"),Buffer.from(rest.split(",")[1],"base64"));
});

test("Journey never holds, snaps back or drops input while scrolling", async ({page},info) => {
  test.skip(info.project.name !== "1440", "The pinned transport has one desktop path.");
  // A photograph that fails to load must not change the track or the pin.
  await page.route(/archive\/2022\/photo-1/, route => route.abort());
  await page.goto("/?quality=high");
  await enterExperience(page);
  const height = page.viewportSize()!.height;
  const start = await page.locator("#journey").evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const samples = await page.evaluate(([from, distance]) => new Promise<number[][]>(resolve => {
    const strip = document.querySelector<HTMLElement>("[data-strip]")!;
    const result: number[][] = [];
    const steps = 48;
    let index = 0;
    window.scrollTo(0, from);
    requestAnimationFrame(function step() {
      const progress = index++ / steps;
      const there = 1 - Math.abs(1 - progress * 2);
      result.push([scrollY, new DOMMatrix(getComputedStyle(strip).transform).m41]);
      window.scrollTo(0, from + distance * there);
      if (progress < 1) requestAnimationFrame(step); else resolve(result);
    });
  }), [start + 4, height * last / 2 - 8]);
  // The strip ends with its last card flush right, so each year moves an equal share of that travel.
  const width = await page.locator("[data-strip]").evaluate((el, span) => (el.scrollWidth - el.clientWidth) / span, last);
  const deltas = samples.slice(1).map((sample, i) => Math.abs(sample[0] - samples[i][0]));
  const lag = Math.max(...deltas) / (height / 2) * width + 2;
  for (const [y, x] of samples.slice(2)) expect(Math.abs(-x - (y - start) / (height / 2) * width)).toBeLessThanOrEqual(lag);

  await page.evaluate(y=>window.scrollTo(0,y), start + 100);
  await page.waitForTimeout(500);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(120);
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 100 + height * .7);
});

test("the cursor label stays with the pointer and out of the header", async ({page,isMobile}) => {
  test.skip(isMobile, "The cursor label needs a fine pointer.");
  await page.goto("/?quality=high");
  await enterExperience(page);
  const start = await page.locator("#journey").evaluate(el=>el.getBoundingClientRect().top+scrollY);
  await page.evaluate(y=>window.scrollTo(0,y), start + 20);
  await page.mouse.move(500, 400);
  const label = page.locator("[data-cursor-lock] > .label");
  await expect(label).toHaveText(siteCopy.view);
  await expect.poll(async () => {
    const box = (await label.boundingBox())!;
    return Math.hypot(box.x - 500, box.y - 400);
  }).toBeLessThan(30);
  await page.mouse.move(700, 30);
  await expect(label).toBeHidden();
});
