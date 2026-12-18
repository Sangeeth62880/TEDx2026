# TEDxCUSAT 2026: ANOMALY (agent rules)
Read /docs/HANDOVER.md (full context) and /docs/DESIGN.md (decision log) before any task.

## What this is
Official website for the TEDxCUSAT "ANOMALY" event (Cochin University of Science and Technology, Kochi).
Goal: Awwwards-level: sleek, minimal, cinematic, dark. Everything must feel connected and intentional.

## The concept: "The Observer Effect"
The site is a perfectly ordered system that an anomaly keeps breaking. The pattern is CLEAN where the cursor is, and CORRUPTED where it is not. The one visual material is DUST. Every section is a variation on this rule.

## Do not break these
1. The hero shader was ported from a reference repo and is a PROTECTED ASSET. Do not rewrite, "improve" or replace it. Changes must be additive (new uniforms/hooks), logged in DESIGN.md, with proof that the default output is unchanged.
2. Glitch vocabulary is LIMITED to: slice shift, frame hold / stepped motion (~8-12 fps feel), pixel-sort smear, ordered dither / halftone, pixelation, dropout, redaction bars, character scramble (mono text only, always settles), baseline drift, scanline sweep, film grain.
3. BANNED: RGB split / chromatic aberration, neon / cyberpunk, VHS wobble overlays, purple or blue gradients, glassmorphism, rounded gradient cards, bounce/elastic easing, constant flicker loops, matrix rain.
4. At most ONE ambient anomaly effect active at a time (shared scheduler, 6 s minimum gap).
5. Never reuse effects from last year's site (tedxcusat.in): no ring of years, no tilted photo walls, no reaching hands, no eye.
6. Never invent content: no speakers, quotes, dates, stats, tiers, prices, bios, captions. Missing data = `TODO:` in content.ts, rendered as `TBA` through the `tba()` helper. A raw "TODO" must never appear on screen.
7. Palette is fixed (see HANDOVER Section 3). No other hues.
8. Minimal means minimal: show only necessary information. No filler copy, no feature grids, no "why attend" blocks.
9. Every animation needs a reason, a reduced-motion branch, and a performance budget.

## Scrapped decisions (do NOT reintroduce)
- Photos inside the About section / a shared `DustImage` component (scrapped: looked repetitive).
- A pinned, scroll-hijacking horizontal Team section (replaced by an optional overlay).
- A shortened "repeat visit" loader; a loader whose length depends on cache or load speed.
- Re-doing the hero-figure dust animation on the Merch page.
- RGB-split glitch text.

## Performance rules
- ONE master loop: gsap.ticker drives Lenis and the WebGL Experience. No extra requestAnimationFrame loops.
- No `mix-blend-mode` on the cursor over the canvas. The cursor centre is never smoothed.
- No layout reads (getBoundingClientRect, offsetTop) in scroll/pointer/tick handlers. Cache rects on resize/refresh.
- No React state updates per frame or per scroll event. Write to refs / style.transform.
- Measure only with the production build (`next build && next start`), never `next dev`.
- Respect the adaptive quality tiers (HIGH / MID / LOW) and `?perf`.

## Process rules
- Work one task at a time. Change only what was asked. Do not refactor unrelated code.
- Before changing visuals, capture "before" screenshots (1440x900 and 390x844). After the change, capture "after" and compare.
- WebGL in headless Chromium needs: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist. Software GL timings are not representative. Use `?perf` on a real GPU for final numbers.
- Every task ends with: acceptance checks ticked with evidence (file paths of captures or test output), and 3-5 lines added to /docs/DESIGN.md.
- If a required asset or fact is missing, STOP and ask. Do not substitute or fabricate.
- Commit per task with a clear message.

## Cost and quality rules (Round 1)
- Capture only what the change affects: 1440x900 and 390x844. No 1920 unless the change is layout-level. Max 1 self-critique round per prompt unless a check fails.
- No raw `TODO` may ever render. Use a helper `tba(value)` that returns 'TBA' (mono, muted) for any value starting with 'TODO'.
- Persistent canvas lives in the root layout so it survives route changes.
- Do not add effects outside the glitch vocabulary in PLAN.md. No RGB split.
- Measure performance with the production build (`next build && next start`), never `next dev`.
- Log what changed and why in /docs/DESIGN.md (3-5 lines per prompt).
