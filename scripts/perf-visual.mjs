// Deterministic screenshots of every page, section and transition, to compare two builds pixel by pixel.
// capture: node scripts/perf-visual.mjs capture --dir <built project> --out <folder> [--size 1440x900] [--port 3320] [--chrome ...]
// compare: node scripts/perf-visual.mjs compare --a <folder> --b <folder> [--out <folder for diff images>]
// The page's clock is fake and Math.random is constant, so the same scroll position gives the same frame.
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [mode, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1]; };

if (mode === "compare") {
  const a = resolve(option("a")), b = resolve(option("b")), out = option("out");
  if (out) mkdirSync(out, { recursive: true });
  const names = [...new Set([...readdirSync(a), ...readdirSync(b)])].filter(name => name.endsWith(".png")).sort();
  let failures = 0;
  for (const name of names) {
    const [left, right] = await Promise.all([a, b].map(folder => sharp(join(folder, name)).removeAlpha().raw().toBuffer({ resolveWithObject: true }).catch(() => undefined)));
    if (!left || !right || left.info.width !== right.info.width || left.info.height !== right.info.height) { console.log(`${name}: missing or another size`); failures++; continue; }
    const { width, height } = left.info, mask = Buffer.alloc(width * height);
    let changed = 0, visible = 0, worst = 0;
    for (let i = 0; i < mask.length; i++) {
      const delta = Math.max(Math.abs(left.data[3 * i] - right.data[3 * i]), Math.abs(left.data[3 * i + 1] - right.data[3 * i + 1]), Math.abs(left.data[3 * i + 2] - right.data[3 * i + 2]));
      if (!delta) continue;
      changed++;
      worst = Math.max(worst, delta);
      // Below 8 of 255 no one can see it on a screen.
      if (delta > 8) { visible++; mask[i] = 255; }
    }
    if (visible) failures++;
    console.log(`${visible ? "DIFF" : "same"} ${name}: ${visible} px over 8/255 (${(visible / mask.length * 100).toFixed(3)}%), ${changed} px changed at all, worst ${worst}`);
    if (visible && out) await sharp(mask, { raw: { width, height, channels: 1 } }).png().toFile(join(out, name));
  }
  console.log(`${names.length - failures} of ${names.length} match`);
  process.exit(0);
}

const dir = resolve(option("dir", ".")), out = resolve(option("out")), port = Number(option("port", 3320));
const [width, height] = option("size", "1440x900").split("x").map(Number);
const url = `http://127.0.0.1:${port}`;
const wait = ms => new Promise(done => setTimeout(done, ms));
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, [resolve(dir, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: dir, stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100; i++) { try { if ((await fetch(url)).ok) break; } catch { /* Starting */ } await wait(150); }
const browser = await chromium.launch({ ...(option("chrome") ? { executablePath: option("chrome") } : { channel: "chrome" }), headless: true, args: ["--use-angle=metal", "--enable-gpu"] });

const passed = (page, name) => page.evaluate(name => performance.getEntriesByName(name).length > 0, name);
async function open(path, held = false) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.clock.install({ time: new Date("2026-12-20T12:00:00+05:30") });
  // The fake clock drops the page's marks, and the intro reads them.
  await page.addInitScript(() => {
    const marks = [];
    performance.mark = (name, options) => { const mark = { name, entryType: "mark", startTime: options?.startTime ?? performance.now() }; marks.push(mark); return mark; };
    performance.getEntriesByName = name => marks.filter(mark => mark.name === name);
  });
  // Held from the start, for the intro: otherwise it has ended by the time the clock stops.
  if (held) await page.clock.pauseAt(new Date("2026-12-20T12:00:01+05:30"));
  await page.goto(url + path, { waitUntil: "load" });
  if (!held) await page.clock.pauseAt(new Date("2026-12-20T12:00:30+05:30")).catch(() => {});
  return page;
}
/** Frames one by one, so the GPU and the decoders keep up with the fake clock. */
const frames = async (page, count) => { for (let i = 0; i < count; i++) await page.clock.runFor(16); };
const shot = (page, name, options) => page.screenshot({ path: join(out, `${name}.png`), animations: "disabled", ...options });
const idle = async page => { await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter(image => image.loading === "eager" && image.currentSrc).map(image => image.decode().catch(() => {}))])); await wait(120); };

async function home() {
  const page = await open("/");
  await wait(800);
  // The intro waits for its assets, so its own marks give the time.
  for (let i = 0; i < 400 && !await passed(page, "calibration:visible"); i++) { await frames(page, 1); await wait(10); }
  for (let i = 0; i < 400 && !await passed(page, "calibration:released"); i++) await frames(page, 4);
  if (!await passed(page, "calibration:released")) throw new Error("The intro never ended.");
  await frames(page, 30);
  await wait(900);
  await frames(page, 30);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const tops = await page.evaluate(() => ["about", "journey", "speakers", "countdown", "past-speakers", "footer"].map(id => {
    const element = document.getElementById(id), box = element.parentElement.classList.contains("pin-spacer") ? element.parentElement : element;
    return [id, Math.round(box.getBoundingClientRect().top + scrollY)];
  }));
  const stops = [...Array.from({ length: Math.floor(max / (height * .4)) + 1 }, (_, i) => [`y${String(Math.round(i * .4 * 100)).padStart(4, "0")}`, Math.round(i * .4 * height)]), ...tops.map(([id, y]) => [`at-${id}`, Math.min(max, y)])].sort((a, b) => a[1] - b[1]);
  for (const [name, y] of stops) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), y);
    await wait(60);
    await frames(page, 4);
    await idle(page);
    await frames(page, 2);
    await shot(page, `home-${name}`);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await wait(60);
  await frames(page, 20);
  await shot(page, "home-full", { fullPage: true });
  await page.close();
}

async function loader() {
  const page = await open("/", true);
  await wait(1200);
  for (let i = 0; i < 400 && !await passed(page, "calibration:visible"); i++) { await frames(page, 1); await wait(10); }
  await frames(page, 20);
  for (let step = 0; step < 13; step++) { await wait(60); await shot(page, `loader-${String(step).padStart(2, "0")}`); await frames(page, 30); }
  await page.close();
}

async function inner(path, name) {
  const page = await open(path);
  await wait(500);
  await frames(page, 120);
  await idle(page);
  await frames(page, 60);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0, i = 0; ; y += height * .8, i++) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), Math.min(max, y));
    await wait(80);
    await frames(page, 8);
    await idle(page);
    await frames(page, 70);
    await shot(page, `${name}-${i}`);
    if (y >= max) break;
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await frames(page, 20);
  await shot(page, `${name}-full`, { fullPage: true });
  await page.close();
}

async function transitions() {
  const page = await open("/merch");
  await wait(500);
  await frames(page, 120);
  for (const path of ["/team", "/merch", "/tickets", "/merch", "/"]) {
    await page.hover(`[data-site-header] a[href="${path}"]`);
    await page.mouse.move(width / 2, height * .95);
    await frames(page, 30);
    await wait(250);
    await page.evaluate(path => document.querySelector(`[data-site-header] a[href="${path}"]`).click(), path);
    const name = `route-to${path === "/" ? "-home" : path.replace("/", "-")}`;
    for (const at of [1, 2, 3]) { await frames(page, 11); await shot(page, `${name}-cover-${at}`); }
    for (let i = 0; i < 300 && await page.evaluate(() => document.querySelector("[data-route-dust]").dataset.routeDust !== "reveal"); i++) { await frames(page, 1); await wait(15); }
    for (const at of [1, 2, 3]) { await frames(page, 11); await wait(40); await shot(page, `${name}-reveal-${at}`); }
    await frames(page, 150);
    await wait(150);
  }
  await page.close();
}

await Promise.all([home(), loader(), inner("/team", "team"), inner("/merch", "merch"), inner("/tickets", "tickets"), transitions()]);
console.log(`${readdirSync(out).length} captures in ${out}`);
await browser.close();
server.kill();
