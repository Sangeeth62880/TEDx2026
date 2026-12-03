import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const chromiumFlags = JSON.parse(readFileSync(new URL("./chromium.json", import.meta.url), "utf8"));
const usage = "Usage: npm run frames -- <url> [--count 12] [--interval 100] [--width 1440] [--height 900] [--out test-results/frames]";

function integer(raw, label, minimum) {
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`--${label} must be an integer of at least ${minimum}`);
  }
  return value;
}

async function capture() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      count: { type: "string", default: "12" },
      interval: { type: "string", default: "100" },
      width: { type: "string", default: "1440" },
      height: { type: "string", default: "900" },
      out: { type: "string", default: "test-results/frames" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (positionals.length !== 1) throw new Error(usage);
  const url = new URL(positionals[0]);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Use an HTTP or HTTPS URL");

  const count = integer(values.count, "count", 1);
  const interval = integer(values.interval, "interval", 0);
  const width = integer(values.width, "width", 1);
  const height = integer(values.height, "height", 1);

  const browser = await chromium.launch({ args: chromiumFlags });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded" });
    if (!response?.ok()) throw new Error(`Page returned HTTP ${response?.status() ?? "unknown"}`);
    await page.evaluate(() => document.fonts.ready);
    await mkdir(values.out, { recursive: true });

    const start = performance.now();
    for (let index = 0; index < count; index++) {
      const wait = start + index * interval - performance.now();
      if (wait > 0) await delay(wait);
      const elapsed = Math.round(performance.now() - start);
      const filename = `frame-${String(index + 1).padStart(4, "0")}-${String(elapsed).padStart(5, "0")}ms.png`;
      await page.screenshot({ path: join(values.out, filename) });
      console.log(filename);
    }
  } finally {
    await browser.close();
  }
}

capture().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
