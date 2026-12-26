import { defineConfig, devices } from "@playwright/test";
import chromiumFlags from "./scripts/chromium.json";

const port = process.env.TEDX_PLAYWRIGHT_PORT ?? "3100";
/** The backend every page reads its event details from. See scripts/fixture-backend.mjs. */
const backendPort = Number(port) + 50;
const baseURL = `http://127.0.0.1:${port}`;
const serverScript = process.env.TEDX_PLAYWRIGHT_SERVER === "production" ? "start" : "dev";

export default defineConfig({
  testDir: "./scripts",
  outputDir: "test-results/playwright",
  reporter: "list",
  workers: 2,
  timeout: 60_000,
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { args: chromiumFlags },
  },
  projects: [
    { name: "1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "1920", use: { viewport: { width: 1920, height: 1080 } } },
    {
      name: "390",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        deviceScaleFactor: 1,
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: [{
    command: `node scripts/fixture-backend.mjs ${backendPort}`,
    url: `http://127.0.0.1:${backendPort}/site/`,
    reuseExistingServer: !process.env.CI,
  }, {
    command: `npm run ${serverScript} -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    env: { TICKETS_BACKEND_URL: `http://127.0.0.1:${backendPort}` },
    reuseExistingServer: serverScript === "dev" && !process.env.CI,
  }],
});
