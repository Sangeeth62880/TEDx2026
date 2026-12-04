# Hero atmosphere and ANOMALY material

## Self-critique

- The first grain hash produced diagonal structure on both the ground and the headline. The integer pixel hash removed that structure, while the 12 fps seed preserves the stepped grain.
- The lower-third bands began at the same hard line across the whole word and read like a barcode. They now grow into the last 30% of the cap height and retain their 2 px lines on 6 px spacing.
- The initial glow spread into the lower frame, especially on mobile. The squared radial falloff draws the visible warmth closer to the head.
- The foreground rule was drawn over the original frame rule during hand-off. The original border keeps its layout dimensions, with one visible line above the canvas.
- The canvas slices ran past the hairline during T1. T1 now clips the word to the existing frame.
- At 390 px the old touch framebuffer undersampled the new lettering. The canvas now paints the word at the available tier DPR and reuses the settled portrait passes, while keeping the portrait passes at their original resolution.

## Acceptance

- [x] Dark background with a restrained, head-centred glow and three depths of ambient dust. A is the default for the sparse field. B keeps the glow and frame instruments, and off keeps only the grain and vignette over the base. [A](hero-material/rest.webp) · [B](hero-material/background-b.webp) · [Off](hero-material/background-off.webp)
- [x] Layout and portrait stack checked against the production baseline. The foreground still covers the same part of the last letters, and the DOM still supplies all seven selectable characters. [Before](hero-material/before.webp) · [After](hero-material/rest.webp) · [Geometry and overlap samples](hero-material/measurements.json)
- [x] Grain and contour erosion remain visible at 100% zoom. The observer resolves the edge locally. Native DPR 2 masks retain the letter shape and fill. [Near](hero-material/observer-near.webp) · [Far](hero-material/observer-far.webp) · [Before at DPR 2](hero-material/before-dpr2-ink.png) · [After at DPR 2](hero-material/after-dpr2-ink.png)
- [x] One anomaly can hold the shared lock at a time. The 120 ms one-letter slice, scan, and shedding are sampled from a single 6–9 s slot clock. Reduced motion freezes the materials and omits particles and scheduled events. [Slice](hero-material/slice.webp) · [Scan](hero-material/scan.webp) · [Shedding](hero-material/shedding.webp) · [Event log](hero-material/measurements.json)
- [x] Scroll erosion starts at T1, and samples from the letters’ lower contours become lattice marks. [Early](hero-material/t1-early.webp) · [At 270 px scroll](hero-material/t1.webp) · [Late](hero-material/t1-late.webp) · [Lattice](hero-material/t1-lattice.webp)
- [x] The 390 px layout, eyebrow, and monochrome palette were checked in production. [Mobile before](hero-material/mobile-before.webp) · [Mobile after](hero-material/mobile.webp)

## Production frame cost

Recorded with `next build && next start`, `?perf&quality=mid`, and Playwright Chromium/SwiftShader using the repo’s four GPU launch flags. The overlay reports animation-frame intervals and draw submissions. Those intervals include browser work.

| Viewport | Before p50 / p95 | After p50 / p95 | Before / after draws |
| --- | --- | --- | --- |
| 1440 × 900, settled | 17 / 18 ms | 17 / 18 ms | 3 / 6 |
| 390 × 844, settled | 17 / 17 ms | 17 / 17 ms | 0 / 4 |

The first desktop pass reached 22 ms p95. Packing coverage and edge depth into one read, simplifying glow math, and reducing the ambient tier brought the settled p95 back to 18 ms. Two final rolling windows that still included loader hand-off reached 23 ms p95. The full rolling samples are in [measurements.json](hero-material/measurements.json).

The heading, seven letter boxes, and portrait plane matched the desktop baseline exactly. Mobile heading and plane bounds also matched. The reduced-motion DPR 2 visible-ink intersection-over-union was 0.943–0.961 across the seven letter boxes, including the three boxes intersected by the portrait. That comparison includes the new 2 px bands and eroded edges. The loaded canvas face reported the DOM width setting, `"wdth" 112`. Isolating the portrait composite in Playwright gave 0 occluded interior pixels over the first four letters and 10,114, 8,564, and 24 over the last three. [Occlusion measurement](hero-material/occlusion.json)

All seven shader laboratory comparisons, including the three pointer positions, matched the original fixture pixel for pixel. [Shader golden-frame output](hero-material/shader-golden.json)

The full production verification finished with 64 passing tests and 56 skips. The full log is at `test-results/hero-material/verify-final.log`.
