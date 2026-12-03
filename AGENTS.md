# TEDxCUSAT 2026: ANOMALY
Read /docs/PLAN.md (this plan) before any task. It is the source of truth.

## Non-negotiable
- Concept: "The Observer Effect". Clean where the cursor is, corrupted elsewhere. Material is dust.
- Glitch vocabulary is limited to: slice shift, frame hold/stutter, pixel-sort smear, dither/halftone, pixelation, dropout, redaction, scramble (mono only), baseline drift, scanline sweep, grain.
- BANNED: RGB split/chromatic aberration, neon cyberpunk, VHS overlays, purple/blue gradients, glassmorphism, rounded gradient cards, bounce easing, constant flicker loops, Lorem/fake content.
- Never reuse last year's tedxcusat.in effects (ring of years, tilted photo walls, hands, eye).
- The hero shader ALREADY EXISTS in the reference repo. Do NOT rewrite or "improve" it. Port it faithfully. Any change must be additive (new uniforms/hooks) and logged in /docs/DESIGN.md with before/after captures proving the look is unchanged at default values.
- All copy from /src/content/content.ts; missing = `TODO:` placeholder. Never invent speakers, dates, quotes, stats.
- Max one anomaly effect per viewport at a time. Every effect has a reduced-motion branch.
- Library code (React Bits etc.) is raw material only. If the result looks like the library demo, it fails.

## Process
- Work phase by phase. After each phase run `npm run verify` and Playwright screenshots (1440, 1920, 390) and, for WebGL, frame captures over time.
- Launch Chromium with: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist, so WebGL renders headless.
- Look at your own screenshots and write a critique in /docs/critiques/<phase>.md: list at least 5 things that look generic or off-theme, fix them, re-capture. Repeat up to 3 rounds.
- A phase is not done until every ACCEPTANCE item is checked in /docs/critiques/<phase>.md with evidence (file path of screenshot or test output).
- Commit per phase. Log decisions in /docs/DESIGN.md.