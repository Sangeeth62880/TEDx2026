# Hero Attention Field

## Development overlay

Replayed the extension’s two head insertions in Playwright, opened the Next.js “2 Issues” control, and saved the dialog and error text under `test-results/hero-field/overlay-before.*`.

1. **Hydration failed because the server-rendered text did not match the client.** The extension inserted a style and a script ahead of the app’s two React-managed head nodes. The diagnostic pointed to the bootstrap style in the root layout. The bootstrap now parses as the first child of the body, ahead of the visual content.
2. **Encountered a script tag while rendering React component.** React tried to mount the raw bootstrap script during recovery. The bootstrap is now one server-parsed payload, which React treats as opaque on recovery. The intentional `data-loading` mutation already had `suppressHydrationWarning` scoped to `<html>`; that scope is retained.

The ambient dust pass now submits 300 points per frame.

The same development reproduction finished with zero Next.js issues. The head insertion probe still requests an extension URL, which a clean Playwright profile cannot resolve. That simulated request is outside the app and did not register as an overlay issue.

## Visual critique

- The first desktop frame read as a spoke graphic where long, parallel marks touched. A pitch-aware length cap separates neighboring strokes.
- The first mobile frame looked like a dense panel of rules. The revised marks keep narrow gaps in the tighter grid and use a quieter reflected ramp.
- The red rays near the subject pulled the eye toward their convergence point. Reflectance now tapers toward the head, and the clear zone remains centered on the portrait landmark.
- The first field competed with the eyebrow and link highlights. The lower white point restores the information hierarchy in the dark areas.
- Carrying the original head clearance through the whole scroll morph left holes in the forming lattice. The matched marks recover their coverage as they approach the destination cells.
- Rendering under translucent layers alone would still change their pixels. The instanced pass checks both existing masks, including the alternate horizontal locations that a word slice can occupy.

The supplied Low and fallback High sizes cannot be integer multiples of the 32×18 About grid. The field keeps the requested tier sizes and registers a representative mark to each actual About cell during T1, including mobile’s 16×10 grid. The existing red offset cross remains the destination’s own mark.

## Captures

| Viewport | Rest | Observer | Seam | Scroll | Calm |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 | [Rest](hero-field/desktop-rest.webp) | [Left](hero-field/desktop-cursor-left.webp) · [Head](hero-field/desktop-cursor-head.webp) | [25%](hero-field/desktop-seam-25.webp) · [50%](hero-field/desktop-seam-50.webp) · [75%](hero-field/desktop-seam-75.webp) | [Crosses](hero-field/desktop-scroll.webp) · [Lattice](hero-field/desktop-lattice.webp) | [Calm](hero-field/desktop-static-calm.webp) |
| 390 × 844 | [Rest](hero-field/mobile-rest.webp) | [Left](hero-field/mobile-cursor-left.webp) · [Head](hero-field/mobile-cursor-head.webp) | [25%](hero-field/mobile-seam-25.webp) · [50%](hero-field/mobile-seam-50.webp) · [75%](hero-field/mobile-seam-75.webp) | [Crosses](hero-field/mobile-scroll.webp) · [Lattice](hero-field/mobile-lattice.webp) | [Calm](hero-field/mobile-static-calm.webp) |

[First desktop pass](hero-field/desktop-first-pass.webp) · [First mobile pass](hero-field/mobile-first-pass.webp) · [Overlay before](hero-field/overlay-before.webp) · [After](hero-field/overlay-after.webp)

## Performance

The production server was measured with `?perf&quality=high` at 1440 × 900, DPR 1, with the repository’s four Chromium SwiftShader flags. At 96×54, the field’s settled p95 reached 19 ms against calm’s 18 ms. That exceeded the 0.8 ms trigger and prompted the 80×45 fallback.

| Background | Overlay p50 / p95 | Mean of 180 animation-frame intervals | Draws |
| --- | --- | --- | --- |
| Calm | 17 / 18 ms | 16.85 ms | 6 |
| Off | 17 / 19 ms | 16.67 ms | 5 |
| Field, 80×45 | 17 / 27 ms | 18.89 ms | 7 |
| Field, repeat | 17 / 19 ms | 18.52 ms | 7 |

The fallback still added 1.67–2.04 ms to the mean relative to calm in this software-rendered run. The draw delta is exactly one. The p95 varied across runs. [Calm overlay](hero-field/perf-calm.webp) · [Off overlay](hero-field/perf-off.webp) · [Field overlay](hero-field/perf-field.webp) · [Repeat](hero-field/perf-field-repeat.webp)

## Acceptance

- [x] The field follows the head and the observer, with discrete jitter and visibly separate marks. The head and word remain the brightest elements. [Desktop observer](hero-field/desktop-cursor-left.webp) · [Mobile observer](hero-field/mobile-cursor-left.webp)
- [x] The figure-to-mark ratio was 6.59:1 at 1440 × 900 and 6.29:1 at 390 × 844. The brightest field pixel was 0.00873 in linear sRGB in both viewports, below 1% of the figure peak. Both foreground masks had zero changed pixels against calm. [Measurements](hero-field/measurements.json)
- [x] Both runs blocked the seam with the pointer on the figure, then captured the same stepped sweep at 25%, 50% and 75% after the pointer moved away. The shared scheduler controls the seam and the lettering. [Desktop seam](hero-field/desktop-seam-50.webp) · [Mobile seam](hero-field/mobile-seam-50.webp)
- [x] The strokes straighten and transfer to the existing grid as the figure dissolves. [Desktop T1](hero-field/desktop-scroll.webp) · [Desktop lattice](hero-field/desktop-lattice.webp) · [Mobile T1](hero-field/mobile-scroll.webp) · [Mobile lattice](hero-field/mobile-lattice.webp)
- [x] The High fallback remeasurement recorded precisely one added draw and the frame-time limit above. [Measurements](hero-field/measurements.json)
- [x] The boot clock starts at nav drop. Chromium recorded 104 protected frames and zero early field draws. Its first field submission followed nav drop by 148 ms in this run. [Screencast probe](hero-field/handoff.json)

Production `npm run verify` passed 67 tests with 59 skips. The focused shader laboratory also matched all seven original fixture frames pixel for pixel. [Shader fixture comparisons](hero-field/shader-golden.json)
