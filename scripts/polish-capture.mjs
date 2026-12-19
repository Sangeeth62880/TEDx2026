// Captures every home section at rest plus the route headers, and measures their spacing.
// node scripts/polish-capture.mjs <out-dir> [base-url]
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const [out, base = "http://127.0.0.1:3200"] = process.argv.slice(2);
const sizes = [[1280, 720], [1440, 900], [1920, 1080], [390, 844]];
const browser = await chromium.launch({ args: ["--disable-3d-apis"] });
await mkdir(out, { recursive: true });
const problems = [];
const measure = () => {
  const r = s => { const n = typeof s === "string" ? document.querySelector(s) : s; if (!n) return null; const b = n.getBoundingClientRect(); return { t: b.top + scrollY, b: b.bottom + scrollY, h: b.height }; };
  const round = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? Math.round(v) : v]));
  const res = {};
  for (const id of ["about", "journey", "speakers", "countdown", "past-speakers", "footer"]) {
    const el = document.getElementById(id); if (!el) continue;
    const view = id === "about" ? el.firstElementChild : ["speakers", "countdown"].includes(id) ? el.querySelector('[class*="view"]') : el;
    const cs = getComputedStyle(view), h = el.querySelector("h2"), hr = r(h);
    res[id] = round({ height: view.getBoundingClientRect().height, scroll: view.scrollHeight, padTop: parseFloat(cs.paddingTop), padBottom: parseFloat(cs.paddingBottom), headingAt: hr.t - r(view).t, headingH: hr.h, rowGap: parseFloat(cs.rowGap) || 0 });
  }
  return res;
};
await Promise.all(sizes.map(async ([width, height]) => {
  const context = await browser.newContext({ viewport: { width, height }, ...(width < 500 && { hasTouch: true, isMobile: true }) });
  const name = `${width}x${height}`, data = {};
  const open = async path => {
    const page = await context.newPage();
    page.on("pageerror", e => problems.push(`${name} ${path} ${e.message}`));
    page.on("console", m => { if (m.type() === "error" && !/WebGL/.test(m.text())) problems.push(`${name} ${path} ${m.text()}`); });
    await page.goto(base + path);
    return page;
  };
  await Promise.all([
    (async () => {
      const page = await open("/");
      await page.waitForFunction(() => !document.querySelector(".calibration"), null, { timeout: 30000 });
      await page.waitForTimeout(400);
      data.home = await page.evaluate(measure);
      for (const id of Object.keys(data.home)) {
        await page.evaluate(id => scrollTo({ top: document.getElementById(id).getBoundingClientRect().top + scrollY, behavior: "instant" }), id);
        await page.waitForTimeout(1300);
        await page.screenshot({ path: `${out}/${name}-${id}.jpg`, quality: 80 });
      }
    })(),
    ...["team", "merch", "tickets"].map(async route => {
      const page = await open("/" + route);
      await page.waitForTimeout(2500);
      data[route] = await page.evaluate(() => { const h = document.querySelector("h1").getBoundingClientRect(); return { h1Top: Math.round(h.top), h1Bottom: Math.round(h.bottom) }; });
      await page.screenshot({ path: `${out}/${name}-${route}.jpg`, quality: 80 });
    }),
  ]);
  await writeFile(`${out}/${name}.json`, JSON.stringify(data, null, 1));
  console.log(name, JSON.stringify(data));
}));
console.log("problems", problems);
await browser.close();
