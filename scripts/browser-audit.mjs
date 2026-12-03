import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, firefox, webkit } from "@playwright/test";

const [url = "http://127.0.0.1:3100", output = "test-results/p10-browser"] = process.argv.slice(2);
const flags = JSON.parse(await readFile(new URL("./chromium.json", import.meta.url)));
const results = [];
const include = new Set((process.env.TEDX_BROWSERS ?? "firefox,webkit,chromium").split(","));
const webkitEngine = process.env.TEDX_WEBKIT_PACKAGE ?
  createRequire(import.meta.url)(process.env.TEDX_WEBKIT_PACKAGE).webkit : webkit;
await mkdir(output, { recursive: true });

async function check(engine, name, options, run) {
  if (!include.has(engine)) return;
  let browser;
  try {
    browser = await { chromium, firefox, webkit: webkitEngine }[engine].launch(engine === "chromium" ? { args: flags } : {});
    const page = await browser.newPage(options);
    const errors = [];
    const renderErrors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (/shader (compile|link) failed|framebuffer.*unavailable/.test(message.text())) renderErrors.push(message.text());
    });
    const payload = await run(page);
    await page.screenshot({ path: join(output, name + ".jpg"), type: "jpeg" });
    assert.deepEqual(errors, []);
    results.push({ name, engine, version: browser.version(), renderErrors, ...payload, result: "pass" });
  } catch (error) {
    results.push({ name, engine, browserOpened: Boolean(browser), result: "failed", reason: error.message });
  } finally {
    await browser?.close();
  }
}

const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: "reduce" };
for (const engine of ["firefox", "webkit", "chromium"]) {
  await check(engine, engine + "-static-shader", { ...mobile, ...(engine === "webkit" ? { isMobile: true } : {}) }, async page => {
    await page.addInitScript(() => {
      if (!window.WebGL2RenderingContext) return;
      const get = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        if (/color_buffer_float|texture_float/i.test(name)) return null;
        return get.call(this, name);
      };
    });
    await page.goto(url);
    await page.locator(".calibration").waitFor({ state: "detached", timeout: 26000 });
    const state = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      return {
        webgl2: Boolean(gl),
        painted: Boolean(document.querySelector("[data-hero-painted]")),
        fallback: getComputedStyle(document.querySelector("[data-hero-fallback]")).visibility === "visible",
        floatColorBuffer: Boolean(gl?.getExtension("EXT_color_buffer_float")),
        highp: gl?.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? null,
        dust: Boolean(document.querySelector("[data-dust-count]")),
      };
    });
    assert.equal(state.dust, false);
    assert(state.painted || state.fallback);
    assert.equal(state.floatColorBuffer, false);
    return state;
  });
}

for (const width of [320, 2560]) {
  await check("chromium", "no-js-" + width, { javaScriptEnabled: false, viewport: { width, height: 900 } }, async page => {
    await page.goto(url);
    const state = await page.evaluate(() => ({
      width: innerWidth,
      layoutWidth: document.documentElement.scrollWidth,
      fallback: getComputedStyle(document.querySelector("[data-hero-fallback]")).visibility === "visible",
      image: document.querySelector("[data-hero-fallback] img").naturalWidth > 0,
      calibration: getComputedStyle(document.querySelector(".calibration")).display,
    }));
    assert.equal(state.layoutWidth, width);
    assert(state.fallback && state.image);
    assert.equal(state.calibration, "none");
    return state;
  });
}

await check("chromium", "webgl-disabled", { viewport: { width: 1440, height: 900 } }, async page => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.startsWith("webgl")) return null;
      return get.call(this, type, ...args);
    };
  });
  await page.goto(url);
  await page.locator(".calibration").waitFor({ state: "detached" });
  const state = await page.evaluate(() => ({
    ready: Boolean(document.querySelector("[data-hero-ready]")),
    dust: Boolean(document.querySelector("[data-dust-count]")),
    fallback: getComputedStyle(document.querySelector("[data-hero-fallback]")).visibility === "visible",
    grain: getComputedStyle(document.querySelector("[data-hero-fallback]"), "::after").backgroundImage !== "none",
  }));
  assert(state.fallback && state.grain && !state.ready && !state.dust);
  return state;
});

if (process.env.TEDX_AXE) {
  await check("chromium", "contrast-and-semantics", { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }, async page => {
    await page.goto(url);
    await page.locator(".calibration").waitFor({ state: "detached" });
    await page.addScriptTag({ path: process.env.TEDX_AXE });
    const result = await page.evaluate(async () => {
      const options = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } };
      const run = await window.axe.run(options);
      return { passes: run.passes.length, incomplete: run.incomplete.map(rule => rule.id),
        violations: run.violations.map(rule => ({ id: rule.id, nodes: rule.nodes.map(node => node.target) })) };
    });
    assert.deepEqual(result.violations, []);
    return result;
  });
}

await writeFile(join(output, "results.json"), JSON.stringify(results, null, 2) + "\n");
for (const result of results) console.log(JSON.stringify(result));
if (results.some(result => result.result !== "pass")) process.exitCode = 1;
