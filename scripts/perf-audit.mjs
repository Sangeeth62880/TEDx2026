// Scroll, loader and memory measurements on the production build, in desktop Chrome with the real GPU.
// node scripts/perf-audit.mjs <scroll|loader|routes|memory|idle> --dir <built project> [--cpu 4] [--port 3310] [--json out.json]
// On Apple Silicon with an x64 Node, Chrome would start under Rosetta. Pass --chrome <script that runs it with arch -arm64>.
// Run one at a time: parallel runs would compete for the CPU and the numbers would mean nothing.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const [mode, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1]; };
const dir = resolve(option("dir", ".")), port = Number(option("port", 3310)), cpu = Number(option("cpu", 1));
const speed = Number(option("speed", 900)), width = Number(option("width", 1440)), height = Number(option("height", 900));
const scale = Number(option("dpr", 2));
const url = `http://127.0.0.1:${port}`;
const wait = ms => new Promise(done => setTimeout(done, ms));
const round = (value, digits = 1) => Number(value.toFixed(digits));

const server = spawn(process.execPath, [resolve(dir, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: dir, stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100; i++) { try { if ((await fetch(url)).ok) break; } catch { /* Starting */ } await wait(150); }

// Chrome's Energy Saver caps every page at 30 fps from 20% battery. It is off here, or the battery level would decide the numbers.
const profile = mkdtempSync(join(tmpdir(), "perf-audit-"));
writeFileSync(join(profile, "Local State"), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
process.on("exit", () => rmSync(profile, { recursive: true, force: true }));
const context = await chromium.launchPersistentContext(profile, { ...(option("chrome") ? { executablePath: option("chrome") } : { channel: "chrome" }), headless: true, args: ["--use-angle=metal", "--enable-gpu", "--js-flags=--expose-gc"], viewport: { width, height }, deviceScaleFactor: scale });
await context.addInitScript(() => {
  window.__long = [];
  new PerformanceObserver(list => { for (const { startTime, duration } of list.getEntries()) window.__long.push([startTime, duration]); }).observe({ type: "longtask", buffered: true });
});
if (rest.includes("--cold")) {
  // macOS keeps compiled shaders between runs. A constant no one else has compiled makes every run a first visit.
  const salt = Math.floor(Math.random() * 1e6) + 1000;
  await context.addInitScript(salt => {
    const source = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
      const vertex = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER, end = text.lastIndexOf("}");
      source.call(this, shader, `${text.slice(0, end)}\n${vertex ? `if (gl_VertexID < -${salt}) gl_Position.x += ${salt}.;` : `if (gl_FragCoord.x < -${salt}.) discard;`}\n}`);
    };
  }, salt);
}
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(String(error)));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
const cdp = await context.newCDPSession(page);
const throttle = rate => cdp.send("Emulation.setCPUThrottlingRate", { rate });
const released = () => page.waitForFunction(() => performance.getEntriesByName("calibration:released").length > 0, undefined, { timeout: 25000 });

async function traced(run) {
  const events = [];
  const collect = ({ value }) => { for (const event of value) events.push(event); };
  cdp.on("Tracing.dataCollected", collect);
  await cdp.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline", "toplevel", "blink.user_timing", "v8.execute"] } });
  const value = await run();
  const complete = new Promise(done => cdp.once("Tracing.tracingComplete", done));
  await cdp.send("Tracing.end");
  await complete;
  return { events, value };
}

/** Main-thread work per section, from trace events, with nested events counted once per kind. */
function summarise(events, frames, sections) {
  const marks = events.filter(event => event.name === "audit:start" && event.cat.includes("user_timing"));
  const origin = marks[0], pid = origin.pid, tid = origin.tid;
  const zero = origin.ts, main = events.filter(event => event.pid === pid && event.tid === tid && event.ph === "X" && event.ts >= zero);
  const kinds = { layout: ["Layout"], style: ["UpdateLayoutTree", "RecalculateStyles"], paint: ["Paint", "PrePaint", "Layerize", "Commit", "UpdateLayer"], script: ["FunctionCall", "EvaluateScript", "FireAnimationFrame", "TimerFire", "EventDispatch"], task: ["RunTask", "ThreadControllerImpl::RunTask"] };
  const rows = [];
  for (const name of [...new Set(sections.map(section => section.name))]) {
    const spans = sections.filter(section => section.name === name);
    const inside = at => spans.some(span => at >= span.from && at < span.to);
    const own = frames.filter(([at]) => inside(at));
    const deltas = own.map(([, delta]) => delta), time = spans.reduce((sum, span) => sum + span.to - span.from, 0);
    const row = { name, seconds: round(time / 1000), fps: round(deltas.length / (deltas.reduce((a, b) => a + b, 0) / 1000 || 1)), dropped: deltas.filter(delta => delta > 25).length, worst: round(Math.max(0, ...deltas)) };
    for (const [kind, names] of Object.entries(kinds)) {
      let end = 0, total = 0, long = 0, worst = 0;
      for (const event of main.filter(event => names.includes(event.name) && inside((event.ts - zero) / 1000)).sort((a, b) => a.ts - b.ts)) {
        const stop = event.ts + event.dur;
        if (stop <= end) continue;
        total += stop - Math.max(end, event.ts);
        end = stop;
        worst = Math.max(worst, event.dur);
        if (event.dur > 50000) long++;
      }
      row[kind] = round(total / time / 10, 2); // per cent of the section's time
      if (kind === "task") { row.long = long; row.worstTask = round(worst / 1000); }
    }
    rows.push(row);
  }
  const long = main.filter(event => kinds.task.includes(event.name) && event.dur > 50000).map(event => {
    const children = main.filter(child => child !== event && child.ts >= event.ts && child.ts + child.dur <= event.ts + event.dur && child.dur > 8000 && !kinds.task.includes(child.name))
      .sort((a, b) => b.dur - a.dur).slice(0, 4).map(child => `${child.name}:${round(child.dur / 1000)} ${child.args?.data?.functionName ?? child.args?.data?.url?.split("/").pop() ?? ""}`);
    const at = (event.ts - zero) / 1000;
    return { at: round(at), ms: round(event.dur / 1000), section: sections.find(section => at >= section.from && at < section.to)?.name, children };
  });
  return { rows, long };
}

const result = { mode, dir, cpu, viewport: `${width}x${height}@${scale}` };
if (mode === "scroll") {
  await page.goto(url);
  await released();
  await wait(2500); // prefetches and the first settled frames
  await throttle(cpu);
  await wait(500);
  const { events, value } = await traced(() => page.evaluate(async pxPerSecond => {
    const names = ["hero", "about", "journey", "speakers", "countdown", "past-speakers", "footer"];
    const bounds = names.map(id => {
      const element = document.getElementById(id), spacer = element.parentElement.classList.contains("pin-spacer") ? element.parentElement : element;
      return [id, spacer.getBoundingClientRect().top + scrollY];
    });
    // A section owns the scroll from the moment its top crosses 60% of the window: that is where its entrance runs.
    const at = y => bounds.findLast(([, top]) => top - innerHeight * .6 <= y)?.[0] ?? "hero";
    const max = document.documentElement.scrollHeight - innerHeight, frames = [], sections = [];
    performance.mark("audit:start");
    const zero = performance.now();
    let direction = 1, y = 0, last = zero, current;
    await new Promise(done => {
      const step = () => {
        const now = performance.now(), delta = now - last;
        last = now;
        frames.push([now - zero, delta]);
        // Fixed steps per frame time, so a slow frame covers the same distance as several fast ones.
        y = Math.min(max, Math.max(0, y + direction * pxPerSecond * Math.min(delta, 100) / 1000));
        window.scrollTo(0, y);
        const name = `${at(y)} ${direction > 0 ? "↓" : "↑"}`;
        if (name !== current?.name) { if (current) current.to = now - zero; sections.push(current = { name, from: now - zero, to: Infinity }); }
        if (y >= max && direction > 0) direction = -1;
        else if (y <= 0 && direction < 0) { current.to = now - zero; done(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    frames.shift();
    return { frames, sections, max, quality: sessionStorage.getItem("tedx:quality") };
  }, speed));
  const { frames, sections, max, quality } = value;
  const deltas = frames.map(([, delta]) => delta), sorted = [...deltas].sort((a, b) => a - b);
  Object.assign(result, { max, tier: quality, fps: round(deltas.length / (deltas.reduce((a, b) => a + b, 0) / 1000)), p95: round(sorted[Math.floor(sorted.length * .95)]), p99: round(sorted[Math.floor(sorted.length * .99)]), dropped: deltas.filter(delta => delta > 25).length, frames: deltas.length, ...summarise(events, frames, sections) });
  console.log(JSON.stringify({ ...result, rows: undefined, long: undefined }));
  console.table(result.rows);
  console.log("long tasks", result.long.length);
  for (const task of result.long.slice(0, 30)) console.log(JSON.stringify(task));
} else if (mode === "loader") {
  await throttle(cpu);
  await page.goto(url);
  await released();
  await wait(1000);
  Object.assign(result, await page.evaluate(() => {
    const mark = name => Math.round(performance.getEntriesByName(name)[0]?.startTime ?? -1);
    const released = mark("calibration:released");
    return { firstPaint: mark("first-contentful-paint"), logoVisible: mark("calibration:visible"), handoff: mark("calibration:nav-drop"), released,
      longTasks: window.__long.filter(([at]) => at < released + 500).map(([at, ms]) => `${Math.round(at)}:${Math.round(ms)}`) };
  }));
  console.log(JSON.stringify(result, undefined, 1));
} else if (mode === "routes") {
  await page.goto(url);
  await released();
  await wait(2500);
  await throttle(cpu);
  result.legs = [];
  for (const path of ["/team", "/", "/merch", "/", "/tickets", "/", "/team", "/"]) {
    const leg = await page.evaluate(async path => {
      window.__long.length = 0;
      const link = [...document.querySelectorAll("[data-site-header] a")].find(link => new URL(link.href).pathname === path && !link.href.includes("#")) ?? document.querySelector('[data-site-header] a[href="/"]');
      const frames = [], began = performance.now();
      let last = began, running = true;
      const step = now => { frames.push(now - last); last = now; if (running) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      const done = new Promise(resolve => window.addEventListener("route:revealed", resolve, { once: true }));
      link.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
      link.click();
      await done;
      const total = performance.now() - began;
      await new Promise(resolve => setTimeout(resolve, 900));
      running = false;
      frames.shift();
      return { path, ms: Math.round(total), fps: Math.round(frames.length / frames.reduce((a, b) => a + b, 0) * 10000) / 10, worst: Math.round(Math.max(...frames)), dropped: frames.filter(ms => ms > 25).length, long: window.__long.map(([at, ms]) => `${Math.round(at - began)}:${Math.round(ms)}`).join(" ") };
    }, path);
    result.legs.push(leg);
    await wait(600);
  }
  console.table(result.legs);
} else if (mode === "profile") {
  // What a home entry and the loader spend their main-thread time on. Build with minification off for readable names.
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  const report = async (name, run) => {
    await cdp.send("Profiler.start");
    await run();
    const { profile: { nodes, samples, timeDeltas } } = await cdp.send("Profiler.stop");
    const byId = new Map(nodes.map(node => [node.id, node])), own = new Map(), total = new Map();
    for (const node of nodes) for (const child of node.children ?? []) byId.get(child).parent = node.id;
    samples.forEach((id, i) => {
      const ms = timeDeltas[i] / 1000, seen = new Set();
      for (let node = byId.get(id), leaf = true; node; node = byId.get(node.parent), leaf = false) {
        const label = `${node.callFrame.functionName || "(anonymous)"}:${node.callFrame.lineNumber}`;
        if (leaf) own.set(label, (own.get(label) ?? 0) + ms);
        if (!seen.has(label)) total.set(label, (total.get(label) ?? 0) + ms);
        seen.add(label);
      }
    });
    const top = map => [...map].filter(([label]) => !/^\((idle|program|root)/.test(label)).sort((a, b) => b[1] - a[1]).slice(0, 32).map(([label, ms]) => `${round(ms)} ${label}`).join("\n  ");
    console.log(`== ${name}\n own\n  ${top(own)}\n total\n  ${top(total)}`);
  };
  await report("loader", async () => { await page.goto(url); await released(); });
  await wait(2000);
  const go = path => page.evaluate(path => new Promise(resolve => {
    window.addEventListener("route:revealed", () => setTimeout(resolve, 300), { once: true });
    document.querySelector(`[data-site-header] a[href="${path}"]`).click();
  }), path);
  await go("/merch");
  await report("back to home", () => go("/"));
} else if (mode === "memory" || mode === "idle") {
  await page.goto(`${url}/?perf`);
  await released();
  await wait(3000);
  await cdp.send("HeapProfiler.enable");
  const read = async () => {
    for (let i = 0; i < 3; i++) { await cdp.send("HeapProfiler.collectGarbage"); await wait(150); }
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const { documents, nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
    const live = await page.evaluate(() => {
      let triggers = 0;
      window.dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: list => { triggers = list.length; } }));
      return { triggers, canvases: document.querySelectorAll("canvas").length, elements: document.querySelectorAll("*").length };
    });
    const contexts = async () => {
      const { result: proto } = await cdp.send("Runtime.evaluate", { expression: "WebGL2RenderingContext.prototype" });
      const { objects } = await cdp.send("Runtime.queryObjects", { prototypeObjectId: proto.objectId });
      const { result: length } = await cdp.send("Runtime.callFunctionOn", { objectId: objects.objectId, functionDeclaration: "function(){return this.length}", returnByValue: true });
      await cdp.send("Runtime.releaseObject", { objectId: objects.objectId });
      return length.value;
    };
    return { heapMB: round(usedSize / 1048576, 2), documents, nodes, listeners: jsEventListeners, webgl: await contexts(), ...live };
  };
  result.samples = { load: await read() };
  if (mode === "memory") {
    const go = path => page.evaluate(path => new Promise(resolve => {
      window.addEventListener("route:revealed", () => setTimeout(resolve, 250), { once: true });
      const links = [...document.querySelectorAll("a")];
      (links.find(link => link.pathname === path && !link.hash) ?? links.find(link => link.pathname === path)).click();
    }), path);
    for (let trip = 1; trip <= 5; trip++) {
      for (const path of ["/team", "/", "/merch", "/", "/tickets", "/"]) await go(path);
      if (trip === 1 || trip === 5) result.samples[`trip${trip}`] = await read();
    }
  } else {
    const minutes = Number(option("minutes", 5));
    await wait(minutes * 60000);
    result.samples[`idle${minutes}min`] = await read();
  }
  console.table(result.samples);
}
result.errors = errors;
if (errors.length) console.log("errors", errors.slice(0, 5));
if (option("json")) writeFileSync(option("json"), JSON.stringify(result, undefined, 1));
await context.close();
server.kill();
