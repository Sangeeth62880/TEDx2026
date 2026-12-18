---
name: particle-loader
description: Build the TEDx logo to dust to hero-figure particle loader and the handoff into the live hero.
---

# Pipeline
1. Sample targets: draw the TEDx logo (SVG) and the hero cutout PNG to offscreen canvases, read pixels, build point arrays (x, y, brightness/alpha, colour). Cap points: ~60k desktop, ~20k mobile (detect and degrade).
2. Render with Three.js/OGL Points (or GPGPU with a data texture if needed). Vertex shader does the motion; no per-particle CPU updates.
3. Sequence (about 3.5-4.5s total, then skippable/immediate on repeat visits via sessionStorage):
   a. Particles drift as faint dust (curl noise), assemble into the TEDx logo, hold ~0.6s with a progress count (real asset progress, not fake).
   b. Logo releases into dust, swirls, and converges into the hero figure. Edge points land first, interior fills, red channel blooms last.
   c. Crossfade to the real hero element underneath; dust that is left over drifts off and fades. No visible jump or layout shift.
4. Interaction: after settling, mouse proximity disturbs nearby particles (small radius, springy return). This is the first "anomaly".
5. Fallbacks: reduced-motion = short fade from logo to hero. No-WebGL = CSS fade. Always provide a Skip control.
6. Verify: screenshot frames at t = 0, 1, 2, 3, 4s, check hand-off alignment at 1440/1920/390, check memory and FPS.