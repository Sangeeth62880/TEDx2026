import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [url = "http://127.0.0.1:3100", output = "test-results/p10-scroll", mode] = process.argv.slice(2);
const sheetOnly = mode === "--sheet-only";
const browser = sheetOnly ? null : await chromium.launch({ args: JSON.parse(await readFile(new URL("./chromium.json", import.meta.url))) });
const root = join(output, "frames");
const width = 1440, height = 900, interval = 100, step = 88;
await mkdir(root, { recursive: true });

try {
  const entries = sheetOnly ? JSON.parse(await readFile(join(output, "frames.json"), "utf8")) : [];
  if (browser) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.addInitScript(() => sessionStorage.setItem("tedxcusat:calibrated", "1"));
    await page.goto(url);
    await page.waitForFunction(() => !document.querySelector(".calibration") && document.querySelector("#footer"));
    await page.evaluate(() => document.fonts.ready);
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    const limit = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0, index = 0; ; y = Math.min(limit, y + step), index++) {
      await page.evaluate(top => {
        scrollTo(0, top);
        dispatchEvent(new Event("scroll"));
      }, y);
      await page.clock.runFor(interval);
      const state = await page.evaluate(() => {
        const top = id => Math.round(document.getElementById(id).getBoundingClientRect().top);
        return {
          y: scrollY, about: top("about"), journey: top("journey"), speakers: top("speakers"),
          team: top("team"), store: top("store"), tickets: top("tickets"), footer: top("footer"),
          hud: document.querySelector("[data-hud-section]")?.textContent,
          scan: document.getElementById("store").hasAttribute("data-scanning"),
          gather: document.getElementById("tickets").dataset.gather,
          restore: document.getElementById("footer").dataset.restore,
        };
      });
      const file = `${String(index * interval).padStart(5, "0")}ms.jpg`;
      await page.screenshot({ path: join(root, file), type: "jpeg", quality: 80 });
      entries.push({ file, timeMs: index * interval, ...state });
      if (y === limit) break;
    }
    await writeFile(join(output, "frames.json"), JSON.stringify(entries, null, 2) + "\n");
  }
  const spans = [
    ["T1", "about", [880, 530, 180]], ["T2", "journey", [800, 440, 110]],
    ["T3", "speakers", [820, 450, 100]], ["T4", "team", [850, 670, 450]],
    ["T5", "store", [840, 500, 155]], ["T6", "gather", [.12, .52, .99]],
    ["T7", "restore", [.08, .45, 1]],
  ];
  const tiles = await Promise.all(spans.flatMap(([name, key, targets], row) => targets.map(async (target, col) => {
    const frame = entries.reduce((best, item) => Math.abs(item[key] - target) < Math.abs(best[key] - target) ? item : best);
    const base = await sharp(join(root, frame.file)).resize(400, 250).toBuffer();
    const label = Buffer.from(`<svg width="400" height="24"><rect width="400" height="24" fill="#151317"/><text x="10" y="17" fill="#edece7" font-size="13" font-family="monospace">${name} · ${frame.file}</text></svg>`);
    const input = await sharp(base).composite([{ input: label, left: 0, top: 0 }]).toBuffer();
    return { input, left: col * 400, top: row * 250 };
  })));
  await sharp({ create: { width: 1200, height: spans.length * 250, channels: 3, background: "#151317" } })
    .composite(tiles).jpeg({ quality: 87 }).toFile(join(output, "transitions.jpg"));
  console.log(`${entries.length} frames sampled at ${interval} ms`);
} finally {
  await browser?.close();
}
