# ANOMALY release QA

## Performance

The mobile audits used Lighthouse 12.8.2 and its standard simulated mobile profile on local production builds. The release reached **92 performance and 100 accessibility** with Chrome’s default GPU backend. The forced SwiftShader audit remained below the 85 performance target. Its before/after comparison uses the same browser flags. [Lighthouse methodology](https://developer.chrome.com/docs/devtools/lighthouse/) · [Saved metrics and chunk sizes](critiques/P10/lighthouse.jsonl)

| Mobile metric | Before · SwiftShader | Candidate · SwiftShader | Release · Chrome default GPU |
| --- | ---: | ---: | ---: |
| Performance | 49 | 58 | 92 |
| Accessibility | 100 | 100 | 100 |
| First contentful paint | 1.69 s | 1.03 s | 0.95 s |
| Largest contentful paint | 5.30 s | 3.88 s | 3.30 s |
| Speed Index | 3.91 s | 3.49 s | 1.15 s |
| Total blocking time | 3,120 ms | 3,265 ms | 51 ms |
| Cumulative layout shift | <0.001 | 0 | 0 |
| Initial transfer | 570 KB | 379 KB | 379 KB |
| JavaScript transfer | 239 KB | 221 KB | 221 KB |
| Script requests | 11 | 8 | 8 |

The preceding candidate scored 88 with Chrome’s default backend. A matched default-GPU baseline for the unchanged build was unavailable. The release data above show the practical difference between default compositing and forced software rendering. TBT increased slightly in the matched software run even as startup transfer and both paint timings improved.

The touch path defers WebGL until the first interaction. The homepage also prerenders in production, uses an 11 KB hero picture on narrow screens, and lazy-loads the offscreen Tickets fallback. The 43 KB decoded hero and dust chunk was absent from Lighthouse’s initial touch requests. The Journey and Speakers renderers load with their effects. The Team atlas is only initialized when photos exist and stays at or below 4096 px on either axis. Isolated SwiftShader testing with 40 fixture photos improved from 14.5 fps with full-viewport cursor blending to 59.0 fps after limiting blending to the crosshair and hiding the empty dust surface. The median frame interval was 16.7 ms. [Team frame timing](critiques/P10/team-timing.json)

Active dust samples two seconds of frame intervals. Above 20 ms average it cuts the budget by 25%, fading the affected points over 480 ms. The deterministic check verifies 40,000 → 30,000 → 22,500 and excludes time spent paused. The main drawing buffer is capped at 3072 px per axis. GPU objects are disposed on unmount, the common GSAP clock sleeps when hidden, and the hero, Team, menu and preview stop requesting frames while hidden.

## Motion and transitions

[Coherence audit](critiques/P10-coherence.md) · [Before contact sheet](critiques/P10/before-transitions.jpg) · [Before full scroll](critiques/P10/before-scroll.mp4) · [After contact sheet](critiques/P10/after-transitions.jpg) · [After full scroll](critiques/P10/after-scroll.mp4) · [After frame index](critiques/P10/frame-index.json)

The scroll recording uses Chromium with ANGLE and SwiftShader at 1440 × 900. The capture driver advances a controlled 100 ms clock at each 88 px scroll step. Its numbered JPEGs and per-frame state are preserved in `test-results/p10-before` and `test-results/p10-after`. Both runs sampled 105 frames. Before the fix, T5 scanning and T6 gathering co-occurred in two frames. The final run recorded zero overlapping scan/gather frames, then gather progress of 0.091, 0.558, 0.932 and 1.000 on successive frames. The sequence is for visual inspection and does not measure live FPS.

| Transition | Result and correction |
| --- | --- |
| T1 · Hero → About | The shared canvas carries figure dust into the cross field. About copy holds a uniform readable opacity until the figure leaves the viewport. |
| T2 · About → Journey | The lattice rows flatten and the columns spread into the ruler. The result keeps the shared canvas and the same column registration. |
| T3 · Journey → Speakers | The dust begins at the terminal archive plate where the five slices are visible. The index wipes in while the particles fall. |
| T4 · Speakers → Team | The last bar breaks in five portable steps. The empty public Team tile stays flat. The populated atlas transition was also captured with the development fixture. [T4 fixture](critiques/P10/t4-fixture.jpg) · [Focused cell](critiques/P10/team-focus.jpg) |
| T5 · Team → Store | The scanline begins deeper in the viewport, and the atlas retains its existing sample while the wipe passes. |
| T6 · Store → Tickets | The gather waits for a live T5 scanline to finish and catches up over 280 ms. The dust moves from the corners into the existing figure. |
| T7 · Tickets → Footer | The points arc upward and settle into the footer lattice. The surviving red cross identifies the restored field. |

## Accessibility and compatibility

Canvas layers are named and hidden from the accessibility tree. The hero artwork, Team photos, archive captions, booking states and contact links have DOM equivalents. The desktop and reduced-motion loader announce progress in a polite live region. With reduced motion the hero holds a frame, particles and the custom cursor are absent, and the HUD counter stays at zero. Anchor links and focus use the DOM, including the skip link, the mobile dialog and the final contact controls.

All seven golden samples had SSIM 1.0, zero changed pixels and zero maximum channel difference. Asset checks also passed. [Reference comparison](critiques/P10/hero-golden.png) · [Pixel metrics](critiques/P10/hero-golden.json) The fallback path uses standard RGBA8 targets, with no reliance on floating-point render-target extensions.

- Chromium 159 and Firefox 159 rendered the hero at a 390 px touch viewport with float texture extensions withheld. Both reported 23-bit fragment high precision and drew zero dust under reduced motion. [Browser evidence](critiques/P10/browser-first-pass.json)
- Chromium showed the grain-backed static hero with WebGL disabled. The 320 px static archive overflowed by 35 px in the first probe. Constraining its grid tracks reduced the overflow to zero. The JavaScript-free path exposes the archive and a native mobile menu. [320 px](critiques/P10/no-js-320.jpg) · [1920 px reduced motion](critiques/P10/release-1920.jpg) · [2560 px](critiques/P10/no-js-2560.jpg) · [WebGL-free frame](critiques/P10/webgl-disabled.jpg)
- The axe-core WCAG A/AA run returned 26 passes and zero automatic violations. It flagged color contrast over artwork and link presentation for manual review. Solid-surface checks measured 16.39:1 for ink on the page, 5.36:1 for muted text on the secondary surface and 4.58:1 for small black labels on the red plate. Eroded Tickets lettering measured 4.47:1 and uses the large-text threshold. [Axe results](critiques/P10/browser-first-pass.json)
- Safari iOS remains unverified. Playwright WebKit 2388 crashed before its first page opened. The alternate 2248 build opened a minimal document and crashed on the application. This host has no iOS Simulator runtime. [WebKit retry output](critiques/P10/webkit-retry.json)

## Verification and production boundary

The production build emits the static homepage and the 404. All three lab URLs return 404 and the production request with all preview flags served the live roster and pending Tickets state. The emitted route chunks were also searched for mock and lab strings.

The broad production run reported 47 passes, 58 skips, two flaky cases and four failures. Follow-up checks corrected test waits for lazy assets and the loader clock. The archive renderer now warms its module when Journey approaches the viewport, fixing the missing first smear observed in the serial retry. The production rerun passed all five applicable archive, touch-activation and edge-state checks. After the cursor change, the final build passed all three applicable route-boundary, touch-activation and edge-state checks. The regenerated 1920 px loader captures and timing checks passed in the serial run. Development reruns passed the golden shader, cursor, lab, Team and speaker checks exercised after the fixes.

## Reproduction

Run `npm run verify` for the production suite. Run `npm run verify:shader` against the development shader route for golden frames. With the production site running, use `node scripts/scroll-audit.mjs <url> test-results/p10-after` for numbered frames and a contact sheet. Use `node scripts/browser-audit.mjs <url>` after installing Playwright Firefox and WebKit. Set `TEDX_AXE` to a local axe-core script for the supplemental audit.
