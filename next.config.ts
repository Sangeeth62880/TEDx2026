import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";

const config = (phase: string): NextConfig => ({
  pageExtensions: [...(phase === PHASE_DEVELOPMENT_SERVER ? ["lab.tsx"] : []), "tsx", "ts", "jsx", "js"],
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    root: __dirname,
    rules: { "*.vert": { type: "text" }, "*.frag": { type: "text" } },
  },
});

export default config;
