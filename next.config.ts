import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    root: __dirname,
    rules: { "*.vert": { type: "text" }, "*.frag": { type: "text" } },
  },
};

export default config;
