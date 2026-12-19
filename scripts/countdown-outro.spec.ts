import { expect, test } from "@playwright/test";
import { countdownSection as config } from "../src/data/countdown";
import { enterExperience } from "./intro";

// Scrolling only: the static hero keeps software rendering from distorting the timing.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

test("everything below the top band stays whole, down and back up by wheel", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Desktop only.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource|requires WebGL 2/.test(message.text())) errors.push(message.text()); });
  await page.goto("/?perf");
  await enterExperience(page);
  await page.evaluate(() => scrollTo({ top: document.getElementById("countdown")!.getBoundingClientRect().top + scrollY, behavior: "instant" }));
  await page.mouse.move(700, 450);
  await page.waitForTimeout(700);
  /** What is wrong on screen now: faded text, or a grid row without its marks, below the band. */
  const look = () => page.evaluate(band => {
    const root = document.getElementById("countdown")!, line = innerHeight * band, faults: string[] = [];
    for (const node of root.querySelectorAll<HTMLElement>("h2, [data-unit], [data-line], [data-action], [data-hair]")) {
      const box = node.getBoundingClientRect();
      if (box.bottom > line + 2 && box.top < innerHeight && Number(getComputedStyle(node).opacity) < .99) faults.push(`${node.textContent} ${getComputedStyle(node).opacity}`);
    }
    const canvas = root.querySelector("canvas")!, box = canvas.getBoundingClientRect(), [cols, rows] = canvas.dataset.grid!.split("x").map(Number);
    const cell = box.width / cols, ratio = canvas.width / box.width, context = canvas.getContext("2d")!;
    for (let row = 0; row < rows; row++) {
      if (box.top + (row + 1) * cell <= line + 2) continue;
      const { data } = context.getImageData(0, Math.round((row + .25) * cell * ratio), canvas.width, Math.round(cell * ratio / 2));
      let marks = 0, red = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 20) { marks++; if (data[i] > 150 && data[i + 1] < 90 && data[i + 3] > 200) red++; }
      // Every digit has a mark in its first and last row; the rows between always hold some.
      if (!marks || row >= 4 && row < 11 && red < 20) faults.push(`row ${row}: ${marks} marks, ${red} red`);
    }
    return { y: scrollY, faults, archive: document.getElementById("past-speakers")!.getBoundingClientRect().top, end: root.getBoundingClientRect().bottom };
  }, config.outro.band);
  for (const way of [1, -1]) {
    let last = (await look()).y;
    for (let i = 0; i < 18; i++) {
      await page.mouse.wheel(0, way * 50);
      await page.waitForTimeout(60);
      const now = await look();
      expect(now.faults, `at ${now.y}`).toEqual([]);
      expect(Math.abs(now.archive - now.end)).toBeLessThan(1);
      if (i % 3 === 2) { expect((now.y - last) * way, "the page keeps moving").toBeGreaterThan(30); last = now.y; }
    }
    // The settle rests either section full screen.
    await expect.poll(async () => { const { archive } = await look(); return Math.round(way > 0 ? archive : archive - 900); }).toBe(0);
  }
  expect(errors).toEqual([]);
});
