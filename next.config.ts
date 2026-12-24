import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants";
import type { NextConfig } from "next";

function prepareScrollTrigger() {
  const source = readFileSync(join(dirname(require.resolve("gsap/package.json")), "ScrollTrigger.js"), "utf8");
  const heartbeat = "return _enabled && requestAnimationFrame(_rafBugFix);";
  if (!source.includes(heartbeat)) throw new Error("Review ScrollTrigger's heartbeat after upgrading GSAP.");
  // Keep the vendor's scroll handlers and queue deferred work on GSAP's ticker.
  // The persistent Lenis callback already provides the plugin's heartbeat.
  const patched = source.replace(heartbeat, "return;")
    .replaceAll("requestAnimationFrame(", "_nextMasterFrame(")
    .replace('"./Observer.js"', '"gsap/Observer"')
    .concat(`
function _nextMasterFrame(callback) {
      const frame = gsap.ticker.frame;
      const run = (_, __, current) => {
        if (current === frame) return;
        gsap.ticker.remove(run);
        callback(performance.now());
      };
      gsap.ticker.add(run);
      return run;
    }
`);
  const folder = join(__dirname, ".generated");
  mkdirSync(folder, { recursive: true });
  const output = join(folder, "ScrollTrigger.js");
  if (!existsSync(output) || readFileSync(output, "utf8") !== patched) writeFileSync(output, patched);
}

const securityHeaders = [
  // No other site may show these pages in a frame. Scripts are not restricted: the pages use inline ones.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const config = (phase: string): NextConfig => {
  if (phase !== PHASE_PRODUCTION_SERVER) prepareScrollTrigger();
  return {
    pageExtensions: [...(phase === PHASE_DEVELOPMENT_SERVER ? ["lab.tsx"] : []), "tsx", "ts", "jsx", "js"],
    devIndicators: false,
    poweredByHeader: false,
    // Files in public keep their names when they change, so they are reused for a day and then checked in the background.
    headers: async () => phase === PHASE_DEVELOPMENT_SERVER ? [] : [{ source: "/:path*", headers: securityHeaders }, {
      source: "/:folder(hero|hero-2026|archive|merch|team)/:file*.:type(avif|webp|png|svg)",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }],
    agentRules: false,
    experimental: { agentUpgrade: false },
    turbopack: {
      root: __dirname,
      resolveAlias: { "gsap/ScrollTrigger": "./.generated/ScrollTrigger.js" },
      rules: {
        "*.vert": { type: "text" },
        "*.frag": { type: "text" },
      },
    },
  };
};

export default config;
