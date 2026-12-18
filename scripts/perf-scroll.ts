import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import flags from "./chromium.json" with { type: "json" };

const stage = process.argv[2];
if (stage !== "before" && stage !== "after") throw new Error("Use before or after.");
const base = process.env.PERF_URL ?? "http://127.0.0.1:3111";
const root = process.env.PERF_OUTPUT_DIR ?? "docs/perf";
const browser = await chromium.launch({ args: flags });
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
type Trace = { name: string; ts: number; dur?: number; pid: number; tid: number; ph: string; args?: { data?: { url?: string; functionName?: string }; name?: string } };

await mkdir(root, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", error => console.error(error));
  await page.goto(base);
  const skip = page.getByRole("button", { name: "SKIP", exact: true });
  if (await skip.isVisible()) await skip.click();
  await page.locator("[data-hero-painted]").waitFor({ state: "attached" });
  await page.locator(".calibration").waitFor({ state: "detached" });
  await page.evaluate(() => document.fonts.ready);
  const cycleTeam = process.env.PERF_TEAM_CYCLE === "1";
  if (cycleTeam) {
    const team = page.locator("#team");
    const open = team.getByRole("button", { name: /VIEW THE TEAM/ });
    await open.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    await open.click();
    await page.locator("[data-team-overlay]:not([data-wipe])").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("[data-team-overlay]").waitFor({ state: "detached" });
    if (await page.evaluate(() => scrollY) !== before) throw new Error("Team changed page scroll.");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  }
  await sleep(1500);
  const cdp = await page.context().newCDPSession(page);
  const trace: Trace[] = [];
  cdp.on("Tracing.dataCollected", ({ value }) => trace.push(...value as unknown as Trace[]));
  const finished = new Promise<void>(resolve => cdp.once("Tracing.tracingComplete", () => resolve()));
  await cdp.send("Tracing.start", { categories: "devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.stack", transferMode: "ReportEvents" });

  const limit = await page.evaluate(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main section[data-hud-name][id], #footer"))
      .map(node => ({ id: node.id, y: node.getBoundingClientRect().top + scrollY }));
    const frames: { t: number; dt: number; y: number; section: string; wheel: number; direction: number; pass: string; pointer: number; cursor: number; error: number | null }[] = [];
    const entries: unknown[] = [];
    const inputs: { t: number; kind: string; x?: number; y?: number; delta?: number }[] = [];
    function serialize(entry: PerformanceEntry) {
      const frame = entry as PerformanceEntry & { scripts?: PerformanceEntry[] };
      return { ...entry.toJSON(), scripts: frame.scripts?.map(script => script.toJSON()) };
    }
    const observer = new PerformanceObserver(list => {
      entries.push(...list.getEntries().map(serialize));
    });
    for (const type of ["longtask", "long-animation-frame"]) if (PerformanceObserver.supportedEntryTypes.includes(type)) observer.observe({ type });
    let pass = "", last = 0, raf = 0, wheels = 0, direction = 0, sequence = 0, rendered = 0, x = 0, y = 0;
    document.addEventListener("wheel", event => {
      if (!pass) return;
      wheels++;
      direction = Math.sign(event.deltaY);
      inputs.push({ t: performance.now(), kind: "wheel", delta: event.deltaY });
    }, { passive: true });
    document.addEventListener("pointermove", event => {
      sequence++;
      x = event.clientX;
      y = event.clientY;
      if (pass) inputs.push({ t: performance.now(), kind: "pointer", x, y });
    }, { passive: true });
    performance.mark("perf-origin");
    window.addEventListener("perf-pass", event => {
      pass = (event as CustomEvent<string>).detail;
      last = 0;
      wheels = 0;
    });
    const run = (t: number) => {
      if (pass) {
        const mark = document.querySelector<HTMLElement>("[data-cursor-crosshair]:not([hidden])");
        const transform = mark?.style.transform.match(/translate3d\(([-.0-9]+)px, ([-.0-9]+)px/);
        const error = sequence && transform ? Math.hypot(Number(transform[1]) + 4.5 - x, Number(transform[2]) + 4.5 - y) : null;
        if (error !== null && error <= 1) rendered = sequence;
        if (last) frames.push({ t, dt: t - last, y: scrollY, section: sections.findLast(section => section.y <= scrollY + innerHeight * .5)?.id ?? "hero", wheel: wheels, direction, pass, pointer: sequence, cursor: rendered, error });
        last = t;
      }
      raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    Object.assign(window, { perfFinish: () => {
      cancelAnimationFrame(raf);
      entries.push(...observer.takeRecords().map(serialize));
      observer.disconnect();
      return { frames, entries, inputs, sections, quality: sessionStorage.getItem("tedx:quality"), origin: performance.getEntriesByName("perf-origin")[0].startTime };
    } });
    return document.documentElement.scrollHeight - innerHeight;
  });
  const pass = (name: string) => page.evaluate(detail => dispatchEvent(new CustomEvent("perf-pass", { detail })), name);
  const commands: { pass: string; delta: number; offsets: number[]; startY: number; finalY: number }[] = [];
  for (const [name, delta, end] of [
    ["normal down", 120, limit], ["normal up", -120, 0],
    ["3x down", 360, limit], ["3x up", -360, 0],
  ] as const) {
    const startY = await page.evaluate(() => scrollY);
    await pass(name);
    const offsets: number[] = [];
    const pending: Promise<void>[] = [];
    const start = performance.now();
    for (let i = 0; i < Math.ceil(limit / Math.abs(delta)) + 3; i++) {
      const wait = start + i * 16 - performance.now();
      if (wait > 0) await sleep(wait);
      offsets.push(performance.now() - start);
      pending.push(page.mouse.wheel(0, delta));
    }
    await Promise.all(pending);
    await page.waitForFunction(y => Math.abs(scrollY - y) <= 2, end, { timeout: 4500 }).catch(() => undefined);
    commands.push({ pass: name, delta, offsets, startY, finalY: await page.evaluate(() => scrollY) });
  }
  await pass("pointer");
  for (let i = 0; i < 40; i++) {
    await page.mouse.move(60 + (i % 20) * 20, 145);
    await sleep(32);
  }
  await sleep(650);
  await pass("");
  await sleep(150);
  const data = await page.evaluate(() => (window as unknown as { perfFinish: () => {
    frames: { t: number; dt: number; y: number; section: string; wheel: number; direction: number; pass: string; pointer: number; cursor: number; error: number | null }[];
    entries: { name: string; entryType: string; startTime: number; duration: number; scripts?: { sourceURL: string; sourceFunctionName: string; invoker: string; duration: number }[] }[];
    inputs: unknown[]; sections: unknown[]; quality: string | null; origin: number;
  } }).perfFinish());
  await cdp.send("Tracing.end");
  await finished;

  const scroll = data.frames.filter(frame => frame.pass !== "pointer");
  const stuck: { y: number; section: string; pass: string; duration: number; wheelEvents: number }[] = [];
  for (let i = 1; i < scroll.length; i++) {
    const first = scroll[i - 1], next = scroll[i];
    if (first.pass !== next.pass || first.y !== next.y || next.wheel <= first.wheel ||
      (next.y <= 2 && next.direction < 0) || (next.y >= limit - 2 && next.direction > 0)) continue;
    let j = i;
    while (scroll[j + 1]?.pass === first.pass && scroll[j + 1].y === first.y) j++;
    if (scroll[j].t - first.t >= 100 && scroll[j].wheel - first.wheel >= 2) {
      stuck.push({ y: first.y, section: first.section, pass: first.pass, duration: scroll[j].t - first.t, wheelEvents: scroll[j].wheel - first.wheel });
    }
    i = j;
  }
  const pointer = data.frames.filter(frame => frame.pass === "pointer");
  const lag: number[] = [];
  let behind = 0;
  for (const frame of pointer) {
    if (frame.error === null || frame.pointer === frame.cursor) {
      if (behind) lag.push(behind);
      behind = 0;
    } else behind++;
  }
  if (behind) lag.push(behind);
  const origin = trace.find(event => event.name === "perf-origin");
  const main = origin ? trace.filter(event => event.pid === origin.pid && event.tid === origin.tid && event.dur && event.ph === "X") : [];
  const at = (t: number) => {
    const frame = scroll.find(frame => frame.t >= t);
    return frame && frame.t - t <= frame.dt + 1 ? frame : undefined;
  };
  const attributed = main.flatMap(event => {
    const frame = at((event.ts - origin!.ts) / 1000 + data.origin);
    return frame ? [{ section: frame.section, y: frame.y, name: event.name, ms: event.dur! / 1000, file: event.args?.data?.url, function: event.args?.data?.functionName }] : [];
  });
  const scripts = data.entries.flatMap(entry => {
    const frame = at(entry.startTime);
    return frame ? (entry.scripts ?? []).map(script => ({ section: frame.section, y: frame.y, name: script.invoker, ms: script.duration, file: script.sourceURL, function: script.sourceFunctionName })) : [];
  });
  const ranked = [...scripts, ...attributed.filter(event => /^(Layout|Paint|UpdateLayoutTree|FunctionCall|EvaluateScript|ParseHTML|ImageDecodeTask|Decode Image)$/.test(event.name))]
    .sort((a, b) => b.ms - a.ms).slice(0, 10);
  const sorted = scroll.map(frame => frame.dt).sort((a, b) => a - b);
  const percentile = (p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  const summary = {
    quality: data.quality === "2" ? "LOW" : data.quality === "1" ? "MID" : "HIGH",
    frames: scroll.length, p50: percentile(.5), p95: percentile(.95),
    over20: sorted.filter(ms => ms > 20).length, over20Percent: 100 * sorted.filter(ms => ms > 20).length / sorted.length,
    longTasks: data.entries.filter(entry => entry.entryType === "longtask" && at(entry.startTime)).length,
    longAnimationFrames: data.entries.filter(entry => entry.entryType === "long-animation-frame" && at(entry.startTime)).length,
    stuck: stuck.length, teamOverlayCycle: cycleTeam, pointerSamples: pointer.filter(frame => frame.error !== null).length,
    cursorLagFrames: pointer.some(frame => frame.error !== null) ? Math.max(0, ...lag) : null,
    passes: Object.fromEntries([...new Set(scroll.map(frame => frame.pass))].map(pass => {
      const frames = scroll.filter(frame => frame.pass === pass);
      const command = commands.find(command => command.pass === pass)!;
      return [pass, { from: command.startY, to: command.finalY, wheelCommands: command.offsets.length, wheelEvents: frames.at(-1)?.wheel }];
    })),
  };
  await writeFile(`${root}/${stage}.json`, JSON.stringify({ limit, summary, ...data, commands, stuck, ranked, trace: attributed }) + "\n");
  console.log(JSON.stringify({ summary, stuck, ranked }, null, 2));

  if (!cycleTeam && stage === "after") {
    const audit = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await audit.addInitScript(() => {
      const original = window.requestAnimationFrame;
      let last = -1, count = 0, max = 0, measuring = false;
      window.requestAnimationFrame = function (callback) {
        return original.call(window, now => {
          if (measuring) {
            if (now !== last) { last = now; count = 0; }
            max = Math.max(max, ++count);
          }
          callback(now);
        });
      };
      Object.assign(window, { startRafAudit: () => { measuring = true; }, endRafAudit: () => { measuring = false; return max; } });
    });
    await audit.goto(`${base}/?perf&quality=high`);
    const skip = audit.getByRole("button", { name: "SKIP", exact: true });
    if (await skip.isVisible()) await skip.click();
    await audit.locator("[data-hero-painted]").waitFor({ state: "attached" });
    await audit.waitForFunction(() => !document.querySelector(".calibration"));
    await audit.evaluate(() => (window as unknown as { startRafAudit: () => void }).startRafAudit());
    await sleep(1200);
    const maximumCallbacks = await audit.evaluate(() => (window as unknown as { endRafAudit: () => number }).endRafAudit());
    const panel = audit.locator("[data-perf-overlay]");
    const high = await panel.textContent();
    await audit.keyboard.press("p");
    await panel.waitFor({ state: "hidden" });
    await audit.keyboard.press("P");
    await panel.waitFor({ state: "visible" });
    await audit.screenshot({ path: `${root}/after-overlay.png` });
    const forced: Record<string, string | null> = { high };
    for (const quality of ["mid", "low"]) {
      await audit.goto(`${base}/?perf&quality=${quality}`);
      if (await skip.isVisible()) await skip.click();
      await audit.locator("[data-hero-painted]").waitFor({ state: "attached" });
      await sleep(350);
      forced[quality] = await panel.textContent();
    }
    await writeFile(`${root}/overlay.json`, JSON.stringify({ maximumCallbacks, toggled: true, forced }, null, 2) + "\n");
    await audit.close();
  }

  for (const width of cycleTeam ? [] : [1440, 390]) {
    const shot = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 844 }, isMobile: width === 390, hasTouch: width === 390 });
    await shot.goto(`${base}/?quality=high`);
    await shot.evaluate(() => document.fonts.ready);
    if (width === 1440) await shot.locator("[data-hero-painted]").waitFor({ state: "attached" });
    await shot.locator(".calibration").waitFor({ state: "detached" });
    for (const section of ["hero", "about", "team"]) {
      await shot.evaluate(id => document.getElementById(id)?.scrollIntoView({ behavior: "instant" }), section);
      await sleep(section === "team" ? 1050 : 250);
      await shot.screenshot({ path: `${root}/${stage}-${width}-${section}.png` });
      if (section === "hero" && width === 1440) {
        await sleep(600);
        await shot.screenshot({ path: `${root}/${stage}-${width}-hero-later.png` });
      }
    }
    await shot.close();
  }
} finally {
  await browser.close();
}
