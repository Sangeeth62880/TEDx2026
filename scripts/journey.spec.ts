import { enterExperience } from "./intro";
import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

test("Journey ruler, missing years and contact sheet", async ({page},info) => {
  const dir = join(process.env.TEDX_JOURNEY_DIR ?? "test-results/journey",info.project.name);
  await mkdir(dir,{recursive:true});
  await page.goto("/?quality=high");
  await enterExperience(page);
  const journey = page.locator("#journey");
  const mobile = info.project.name==="390";
  expect(await journey.locator("[data-frame]").count()).toBe(9);
  expect(await journey.locator("[data-gap]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-frame")))).toEqual(["2020","2025"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
  const start = await journey.evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const height = page.viewportSize()!.height;
  for (const year of [2019, 2020, 2022, 2025, 2026, "TBA"] as const) {
    const frame = journey.locator('[data-frame="'+year+'"]');
    if (!mobile && year === 2020) {
      const held = await page.evaluate(async y => {
        const burst = new Promise<number>(resolve => {
          window.addEventListener("dust:burst", event => resolve((event as CustomEvent).detail.count), {once:true});
          setTimeout(() => resolve(0), 2000);
        });
        window.scrollTo(0,y);
        const count = await burst;
        return { count, y: scrollY, code: document.querySelector("#journey output")!.textContent };
      }, Math.ceil(start+1.3*height*4/8));
      expect(held.count).toBe(20);
      expect(held.code).toBe("2020:00");
      expect(held.y).toBe(Math.ceil(start+1.3*height*4/8));
      await expect(journey.locator("output")).toHaveText(/^2020:0[67]$/);
      await writeFile(join(dir,"hold.json"),JSON.stringify(held,null,2));
    }
    if (mobile) await frame.evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-innerHeight*.15));
    else await page.evaluate(y=>window.scrollTo(0,y),start+Math.ceil((year === "TBA" ? 8 : year-2019)*height*4/8));
    await expect(journey).toHaveAttribute("data-year",String(year));
    await page.waitForTimeout(380);
    await page.screenshot({path:join(dir,year+".jpg")});
    if (year === 2026) await expect(frame.getByRole("heading")).toHaveText("Genesis");
    if (year === "TBA") {
      await expect(frame.getByRole("heading")).toHaveText("ANOMALY");
      await expect(journey.locator("output")).toHaveText("TBA");
    }
    if (year===2020) {
      const noise = frame.locator("canvas");
      const sample = () => noise.evaluate(el=>(el as HTMLCanvasElement).toDataURL());
      const first = await sample();
      await expect.poll(sample).not.toBe(first);
      await noise.screenshot({path:join(dir,"dead-next.png")});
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
  await page.evaluate(y=>window.scrollTo(0,y),start+height*4*3/8);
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
