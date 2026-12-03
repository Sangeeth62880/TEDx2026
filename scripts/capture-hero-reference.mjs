import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const baseURL = process.argv[2] ?? "http://127.0.0.1:3198/";
const output = process.argv[3] ?? "docs/critiques/P2/golden";
const flags = JSON.parse(await readFile(new URL("./chromium.json", import.meta.url), "utf8"));
const samples = [
  ["t0", 0], ["t1", 1], ["t2", 2], ["t4", 4],
  ["pointer-left", 2, [192, 160]], ["pointer-middle", 2, [320, 192]], ["pointer-right", 2, [448, 224]],
];

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: flags });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
  await page.route("https://fonts.**", route => route.abort());
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.app?.shader?.isLoaded);
  for (const [name, seconds, pointer] of samples) {
    const url = await page.evaluate(({ seconds, pointer }) => {
      const shader = window.app.shader;
      const draw = shader.drawQuad;
      const raf = window.requestAnimationFrame;
      Object.assign(shader, {
        isRunning: true, t0: 1000, lastNow: 0, fbmAccTime: 0, ditherAccTime: 0, hoverAmount: 0,
        targetHover: 0, rawMX: .5, rawMY: .5, depthMX: .5, depthMY: .5, fbmMX: .5, fbmMY: .5,
      });
      if (pointer) {
        window.dispatchEvent(new MouseEvent("mousemove", { clientX: pointer[0], clientY: pointer[1] }));
      }
      try {
        window.requestAnimationFrame = () => 0;
        const ticks = Math.round(seconds * 60);
        shader.drawQuad = () => {};
        for (let tick = 0; tick < ticks; tick++) shader.render(1000 + tick * 1000 / 60);
        shader.drawQuad = draw;
        shader.render(1000 + ticks * 1000 / 60);
        return shader.canvas.toDataURL("image/png");
      } finally {
        shader.isRunning = false;
        shader.drawQuad = draw;
        window.requestAnimationFrame = raf;
      }
    }, { seconds, pointer });
    await writeFile(join(output, name + ".png"), Buffer.from(url.split(",")[1], "base64"));
    console.log(name);
  }
} finally {
  await browser.close();
}
