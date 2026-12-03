# Production baseline

Measured with `next build`, `next start`, and Chromium at 1440 × 900 using SwiftShader. The first diagnostic run recorded a p95 of 83.3 ms, 25.0% of scroll frames above 20 ms, and zero long tasks. That was before site fixes. The final baseline repeats the test from the untouched `4987702` build with independent 16 ms wheel dispatches. It recorded a p95 of 150.0 ms, 96.3% above 20 ms, 96 long animation frames and 0 long tasks. All four wheel passes reached within 2 px of their boundaries. The cursor trailed sustained pointer movements for dozens of sampled frames. Browser layout/style work and the Experience callback dominate the main-thread trace. The gap between callback cost and wall-clock frame time is consistent with software rendering and compositor backpressure. The ranked events below include nested events, so their costs cannot be summed.

## Suspect checks

| Suspect | Baseline evidence and verdict |
| --- | --- |
| 1. Frame loops | Confirmed. `scroll.ts` uses GSAP and Lenis with `autoRaf: false`. `Experience.frame` independently reschedules itself. Team, Finale, the menu, the fallback loader and portraits also schedule frames. ScrollTrigger 3.15.1 registers a browser heartbeat. |
| 2. CSS scroll conflicts | No authored smooth scroll, scroll snap or sticky pin counterpart. The archive clips its horizontal strip locally. Root overflow changes while calibration or a modal owns a scroll lock. |
| 3. Refresh and sizing | Explicit refresh occurs during setup and GSAP listens for load and resize by default. There are no image-load refresh calls. The logo, hero and Team images reserve dimensions. Archive, speaker and merch paths rely on wrappers or intrinsic size. No storm was established by the baseline trace. |
| 4. Locks, pins and snap | The normal and fast traces reached both ends with zero interior lockups. Calibration and modal teardown release a reference-counted lock. The archive intentionally holds its visual transport for 300 ms at missing years. Its pin range is four viewports, and it has no ScrollTrigger snap. |
| 5. Compositing | The cursor crosshair uses `mix-blend-mode: difference` above the stage and clears a viewport-sized Canvas2D trail. The trace contains layerization and paint work. The blend mode's individual GPU cost cannot be isolated from this trace. Team uses static grayscale and contrast on DOM photos. The subject portrait has a mask on its alternate rendering path. No backdrop blur or large moving shadow found. |
| 6. Layout reads | Confirmed. Archive writes a transform, reads frame width and image rects. Experience and Finale measure DOM geometry independently, and the header rereads title and section bounds while scrolling. Trace includes `UpdateLayoutTree` and `Layout`. |
| 7. React updates | Header active state and Journey's animated gap state change at section/year boundaries. The HUD already uses refs. Cursor follows the smoothed observer sample. No production subscription to the scroll-velocity React hook. |
| 8. Hero GPU | Three quad submissions (six triangles) per hero frame. Warp and composite include wide multi-tap filters. The FBOs already match the hero plane and the final quad uses its viewport. The renderer clears the full shared surface. Offscreen hero passes and hidden-tab time are already gated, but the canvas and dust continue independently. |
| 9. Dust | Uses GL_POINTS and exits before submission when opacity, residue and bursts are zero. The burst filter allocates each tick. Morph changes upload position and delay buffers and rebuild some targets in `scrollFinale`; settled effects can keep the renderer awake indefinitely. |
| 10. Texture uploads | The live production Team roster and archive photo data have no real image assets, so they do not exercise their GL upload paths. Team decodes its portraits and uploads the atlas synchronously in one batch as soon as decode completes, when populated. |
| 11. Text mutations | HUD frame and progress are already 12 Hz. `scrambleText` runs at 25 Hz while active. Journey's timecode can mutate every render tick. |
| 12. Promotion and images | No broad will-change rule found. Hero assets are local and relatively small. Team uses decode. Blanket content-visibility on the pin and section geometry would affect ScrollTrigger measurement and is deferred. |
| 13. Build | Baseline served by Next's production server. Demo speaker and Team fixtures are development-only. |

## Ten highest-cost scroll events

| Rank | Section | scrollY | ms | Trace attribution |
| ---: | --- | ---: | ---: | --- |
| 1 | store | 7706 | 7.049 | src/gl/Experience.ts → frame (FunctionCall) |
| 2 | tickets | 8113 | 7.000 | src/gl/Experience.ts → frame (FrameRequestCallback) |
| 3 | footer | 8963 | 6.088 | src/gl/Experience.ts → frame (FunctionCall) |
| 4 | team | 6913 | 4.441 | 44notlrw-9rps.js → a (minified production chunk) (FunctionCall) |
| 5 | journey | 5694 | 3.795 | src/gl/Experience.ts → frame (FunctionCall) |
| 6 | hero | 282 | 3.665 | 44notlrw-9rps.js → a (minified production chunk) (FunctionCall) |
| 7 | journey | 4756 | 3.124 | 44notlrw-9rps.js → a (minified production chunk) (FunctionCall) |
| 8 | footer | 8802 | 2.901 | src/gl/Experience.ts → frame (FunctionCall) |
| 9 | store | 7498 | 2.867 | src/gl/Experience.ts → frame (FunctionCall) |
| 10 | about | 963 | 2.572 | 44notlrw-9rps.js → a (minified production chunk) (FunctionCall) |

23 of 24 sampled hero frames exceeded 20 ms. 13 of 14 sampled tickets frames exceeded 20 ms. The browser carries script entries on long animation frames when available. CDP supplies function attribution for shorter callbacks.
