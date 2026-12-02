# Phase 2 · Hero and particle opening

The opening uses the approved lockup and a registered alpha cutout when supplied. A small WebGL program draws the lockup as points, gives the release a directional drift, and lands the portrait edges ahead of the interior. The final ~160 ms crossfade to the independent HTML portrait. The title and any booking action stay available throughout. The effect stops after the handoff.

## Study and refinement

The study used a geometric mark and a faceted silhouette built for testing. Both were served temporarily on an unlinked route in an optimized local build. The first pass held up at mark and dust stages, but the settled shape was faint on wide viewports. The revision lifts the portrait luminance and slightly enlarges its edge points during convergence. It keeps the 1.78-second timeline and the same point budget.

| Treatment | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Sparse settled points | 3 | 4 | 5 | 3 | 5 |
| Refined silhouette edge | 4 | 5 | 5 | 4 | 5 |

[First pass](opening/before-refinement.jpg) · [Refined frames](opening/contact-sheet.jpg) · [Keyboard focus](opening/1440-focus.jpg) · [Reduced-motion still](opening/390-static.jpg)

## Behavior

The animation is optional. A small prepaint check grants a 480 ms startup window in the portrait area only. If the module, images or renderer miss it, the static portrait remains in view. A late module cannot restart the opening. Repeat visits, history restoration, section links, reduced motion, and data-saver settings bypass it. Skip works through a native link. Escape, scroll, viewport resize, and context loss also restore the portrait. Without JavaScript, the server-rendered title and image are available immediately. With neither registered cutout nor approved mark, the public route omits the player.

The canvas samples the exact portrait rectangle using the same centered cover fit, including the mobile overhang. It cancels on resize so the live CSS crop can take over immediately. Asset registration still needs visual confirmation with the approved subject, since a matching aspect ratio alone cannot confirm focal-point alignment.

## Measurement

The lab used headless Chromium with software WebGL enabled, local HTTP, and CSS viewports of 390, 1440, and 1920 px. Over the measured runs, the opening lasted approximately 1.8 s after its first rendered frame, median animation frame intervals were approximately 16.7 ms, and observed CLS was zero. The 390 px comparison showed first contentful paint in roughly 60–72 ms with the opening and roughly 52–80 ms on the static route under reduced motion. These are local single-run comparisons with fixture assets. Real portrait load time, 4G behavior, physical device performance, and field metrics remain unmeasured.

The program uploads one point buffer and updates only time during animation. Desktop caps at 10,500 points and mobile caps at 4,600. The sampled-file setup is deferred and the GPU buffer and program are released when the scene exits.

## Repository artwork check

I repeated the optimized-build test using the repository's transparent white PNG lockup, original 2326 × 1290 portrait, and a lossless alpha WebP derived from its depth map. Both images decode to the same canvas size. Playwright measured the same portrait rectangle before and after the handoff at all three widths.

| CSS width | Opening with opaque still | Opening with transparent still | Observed CLS |
| --- | ---: | ---: | ---: |
| 390 | 1.80 s | 1.78 s | 0 |
| 1440 | 1.79 s | 1.79 s | 0 |
| 1920 | 1.84 s | 1.81 s | 0 |

Times run from the first playing state to the finished state. The median animation frame interval was 16.7 ms in local Chromium. Keyboard and touch Skip, reduced motion, repeat visits, deep links, JavaScript off, WebGL failure, and a 1.2-second delay on either image all passed. These measurements describe a local lab, with mobile width and touch emulated.

The opaque portrait reveals its light rectangular background during the handoff. Use the registered alpha portrait for both the still and the point target when the original art is approved. This keeps the grid visible behind the silhouette and preserves the crop across the transition. The production homepage remains asset-gated. [Repository asset audit](../hero-audit.md)

The organizer approved this treatment for the homepage. The public entry point now uses the PNG lockup and the same registered alpha WebP for the still and particle target.
