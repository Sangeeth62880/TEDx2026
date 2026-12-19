# Performance report

Audit and optimisation of home, `/team`, `/merch`, `/tickets`, the loader and all transitions, 20 December 2026.

**Result.** The site already scrolled at 60 fps on this machine. The real problems were page changes back to home (17 fps at 4× CPU), long tasks while the loader starts, and every visit to home staying in memory. All three are fixed, and no visual difference was introduced.

How it was measured: production build, desktop Chrome on an Apple M1, 1440×900 at DPR 2, weaker machines simulated with DevTools CPU throttling. "Before" is commit `bc2f668`. Single runs unless noted, so differences of a few percent are noise. CPU throttling does not slow the GPU.

## Targets

| Target | Result |
|---|---|
| 60 fps in every scroll section at 1× | Met: 60 fps, no long tasks |
| No long tasks over 100 ms while scrolling at 4× | Met: no long tasks at all, longest task 22.6 ms |
| Page changes at 45 fps or more at 4× | Met: 54.2 to 57.1 fps |
| Lighthouse desktop 90+, CLS ≤ 0.02, TBT ≤ 150 ms | Met on every page |
| No memory growth over round trips and idle | Nearly: nodes, WebGL contexts and triggers are flat. The heap levels off at about 8.7 MB, and 3 small listeners per round trip remain |
| No long task during page changes | **Not fully met.** At 1× some changes still have one or two tasks of 52 to 108 ms. The worst is the first visit to `/tickets` |

## Before and after

### Lighthouse, desktop preset

| Page | Performance | LCP (ms) | TBT (ms) | Speed Index (ms) | CLS | Weight (KB) |
|---|---|---|---|---|---|---|
| / | 94 → **98** | 1112 → 1118 | 157 → **0** | 1106 → 986 | 0 → 0 | 851 → 850 |
| /team | 100 → 100 | 525 → 531 | 0 → 0 | 530 → 391 | 0 → 0 | 739 → 738 |
| /merch | 100 → 100 | 583 → 573 | 0 → 0 | 452 → 418 | 0 → 0 | 613 → 580 |
| /tickets | 98 → **100** | 252 → 254 | 132 → **0** | 301 → 300 | 0 → 0 | 442 → 396 |

Home is the median of three runs (93/94/95 before, 97/98/98 after). The other pages are single runs.
The very first run of the original home page, before macOS had cached its shaders, scored **66 with a TBT of 979 ms**. That is closer to what a new visitor gets. The new build was not given the same first-run Lighthouse test; its shader-cold loader figures are below.

### Loader

| | First paint (ms) | Hand-off (ms) | Released (ms) | Long tasks |
|---|---|---|---|---|
| 1× | 820 → 584 | 6721 → 6461 | 6931 → 6665 | 9, up to 258 ms → **0** |
| 1×, first visit (shader cache empty) | 1648 → 1400 | 7551 → 7264 | 7754 → 7467 | 10, up to **1114 ms** → 3, up to **119 ms** |
| 4× | 2472 → 1692 | 8355 → 7569 | 8577 → 7794 | up to **735 ms** → up to **149 ms** |

The loader's own length is unchanged: about 5.9 s from the logo to the hand-off. It only starts sooner. First paint varied by some 200 ms between sessions, so read the long tasks rather than that gain.

### Scrolling, hero to footer and back

| | 1× | 4× |
|---|---|---|
| Average fps | 60 → 60 | 59 → 59.9 |
| Dropped frames | 4 → 5 | 26 → **9** |
| 99th percentile frame (ms) | 20.4 → 21.4 | 31.1 → **22.5** |
| Long tasks over 50 ms | 0 → 0 | 2 (68.5 in Speakers, 62 in Countdown) → **0** |

By section at 4×, scrolling down. Layout, style and paint are milliseconds per second of scrolling.

| Section and the transition into the next | fps | Layout | Style | Paint | Longest task (ms) |
|---|---|---|---|---|---|
| Hero → About dust | 60.7 → 59.9 | 0.5 → 0.2 | 10.9 → 9.2 | 4.6 → 4.1 | 24.8 → 21.4 |
| About X | 59.3 → 59.6 | 0.6 → 0.4 | 8.0 → 2.8 | 6.4 → 6.3 | 30.0 → 22.0 |
| Journey | 58.8 → 59.3 | 0.8 → 0.6 | 4.2 → 3.2 | 9.0 → 6.9 | 28.8 → 12.0 |
| Speakers pin and changes | 56.6 → 59.9 | 1.7 → 0.6 | 3.4 → 2.1 | 8.9 → 6.6 | 68.5 → 15.5 |
| Countdown, ticking | 59.4 → 60.2 | 0.2 → 0.2 | 8.0 → 5.8 | 7.3 → 5.5 | 62.0 → 17.1 |
| Past speakers | 56.3 → 60.2 | 0.8 → 0.8 | 3.1 → 1.9 | 9.3 → 7.6 | 11.0 → 7.2 |
| Footer entrance | 59.9 → 60.0 | 0.1 → 0.1 | 2.0 → 0.9 | 5.0 → 4.4 | 8.2 → 4.6 |

### Page changes

| To | 1× fps | 1× worst frame (ms) | 4× fps | 4× longest task (ms) |
|---|---|---|---|---|
| Home (four visits) | 46.9–47.8 → **57.9–59.6** | 83 → 67 | 16.6–17.7 → **54.2–55.5** | 361 → 140 |
| /team, first visit | 45.8 → 59.1 | 350 → 50 | 56.7 → 56.0 | 150 → 168 |
| /merch | 54.7 → 57.9 | 217 → 83 | 55.9 → 55.9 | 74 → 74 |
| /tickets | 54.0 → 56.7 | 200 → 117 | 55.2 → 54.9 | 151 → 158 |

### Memory

| | Before | After |
|---|---|---|
| Heap after load | 6.31 MB | 6.05 MB |
| After 5 round trips | 10.51 MB, 15,469 nodes, 1,827 listeners | 8.35 MB, 1,141 nodes, 566 listeners |
| After 9 longer round trips | 12.35 MB, 26,724 nodes, still climbing | 8.71 MB, 1,139 nodes, levelling off |
| Detached nodes after 3 trips | 4,548 | 18 (the cached logo) |
| After 5 minutes idle on home | 6.29 → 6.46 MB | 6.08 → 5.78 MB |
| WebGL contexts, ScrollTriggers on home | 2 after load and 1 after trips, 9 | 2, 9 at every point |

Both WebGL contexts are intentional: the hero and Journey's photo smear. Both are now reused between visits. An automated test checks that the kept GPU objects never add up.

### Bundle and network

| gzip | Before | After |
|---|---|---|
| All JS and CSS | 394.7 KB | 390.5 KB |
| Home JS / CSS | 293.1 / 19.0 KB | 291.5 / 18.6 KB |
| /team | 273.8 / 15.3 | 271.9 / 14.9 |
| /merch | 272.0 / 15.3 | 270.2 / 14.9 |
| /tickets | 275.9 / 15.3 | 274.1 / 14.9 |

Figures come from the built chunks. They include a 38.5 KB polyfill file that modern browsers never fetch. The rest is mostly React DOM and the Next.js runtime (about 118 KB) and GSAP, ScrollTrigger and Lenis with shared site code (67 KB). Only ScrollTrigger is imported from GSAP's plugins. Route code was already split: Merch, Tickets and Team code does not load on home.

Home on load: 46 requests before, 45 after. 3 self-hosted WOFF2 fonts (99 KB), 24 images (424 KB, AVIF and WebP except the hero's depth map, the logo and the grain). No third-party scripts on any page.

## What was slow, and the fix

| Where | Cause | Fix | Impact | Commit |
|---|---|---|---|---|
| Loader, return to home | Shaders compiled on the main thread; all hero assets rebuilt on every visit | Link shaders in parallel ahead of time, mount in steps, keep the GPU assets | First-visit task 1114 → 119 ms; home at 4× 17 → 55 fps (with the next row) | `d958be4` |
| Home entry, loader | Speaker portraits baked in long tasks on every visit | Bake in 4 ms slices, keep the result | As above: about eight 65 to 97 ms tasks per visit gone | `2134d4f` |
| Every visit to home | Chrome held removed `<img sizes>` elements, and each held a whole page; two React references did the same | Release images, clear the references | 4,548 → 18 detached nodes | `bdcd024` |
| Home when idle | Prefetched three pages and every merch photo at once | Prefetch when a visitor reaches for the link | Less loading on home; not measured on its own | `13f3bd0` |
| All pages | Unused ticket lock-on transition and its renderer | Removed. No visitor could trigger it | Lighter `/tickets`; 764 lines gone | `77c4d7c` |
| Route dust, product sheet | Own animation loops; dust drawn behind the footer; hundreds of objects per frame | Shared loop, rest when hidden, reused array | Not measured on its own | `3069029` |
| Journey | DOM queries, media query and layout reads after writes, on every frame | Measured once per resize | Longest task at 4× 28.8 → 12.0 ms (all scroll fixes together) | `966e1fd` |
| Quality safety net | Dropped a whole tier after brief stutter; Chrome's battery saver (30 fps) sent every laptop to the lowest look | Acts only under 45 fps for 3 s, five small steps, logged, undone if they do not help | Tested with made-up frame times; never fired in any run here | `2346fd4` |
| After the hero | Empty full-screen canvas still composited; hero restyled longer than needed; countdown set React state every second | Hide the canvas, stop at the last visible value, set state on change | Style time in About at 4× 8.0 → 2.8 ms/s | `81b8c3d` |
| Dependencies | `three` was never imported | Removed | Install size only | `a3bf62e` |
| Repeat visits | Images revalidated every time | One-day cache with background refresh; no `X-Powered-By` | Fewer requests on return | `9f4c9cd` |
| Loader in strict privacy modes | Found during this work: browsers that hide performance marks recovered only through a React error | The intro also reads the page's own loading flag | Loader always ends | `6339d59` |
| Footer | 1815 px PNG inside an SVG, shown at 144 px | Same pixels as lossless WebP | 44 → 13 KB | `de4ecaf` |

Also `b4f32f3` (order of one attribute, and the GPU test). Audit scripts are `94ca86b` and `b225b11`. If `77c4d7c` stays, keep `6339d59` too.

Checked and left alone because they were already right: image sizes, `srcset` and lazy loading; high priority on the hero image only; font loading (CLS is 0); the lazy map iframe; one Lenis on the GSAP ticker; DPR capped at 2.

## Not applied

- **Hero depth map as lossless WebP** (129 → 77 KB, same pixels). The file is part of the protected hero and its hash is under test, so it needs the owner's go-ahead.
- **A shorter loader.** LCP on home is tied to it. This would change timing.
- **Lighter hero on fast screens** (lower DPR or frame rate). This would change how it looks.
- **Splitting `/tickets`** so that its first visit has no long task. Parts of the form would appear later.

## Hosting

- Serve text with Brotli. `next start` only does gzip.
- Keep `immutable` caching on `/_next/static`, and let the CDN honour `s-maxage` on pages.
- Keep the `Cache-Control` from `next.config.ts` on `/hero`, `/hero-2026`, `/archive`, `/merch` and `/team`. Some static hosts ignore it and need the same rule in their own settings. A replaced image can take a day to reach returning visitors; rename the file to make it immediate.
- Use HTTP/2 or HTTP/3: home makes about 45 requests.

## Visual regression

90 captures per size, at 1440×900 and 1920×1080, with time frozen and randomness fixed: full pages, fixed scroll positions, the loader and the dust transitions. The original was captured twice to learn how much it differs from itself.

| | Match within 8/255 per channel | Original against itself |
|---|---|---|
| 1440×900 | 74 of 90 | 74 of 90 |
| 1920×1080 | 74 of 90 | 78 of 90 |

Team, Merch, Tickets and every page transition match. All remaining differences are on home and in the loader, in things that move on their own: the hero's face, the loader's dust, the scrolling text line and the photo dust. The frames I opened side by side show the same animation caught a frame or so apart. Layout, colour and type are the same.

The protected hero shader passes its golden-frame test, and its shader sources and images are unchanged.

## Tests

1440 px: 84 passed, 16 skipped, 3 failed on the first run. Two came from this work and are fixed (`b4f32f3`): one read the figure before the page was marked ready; the other expected an empty GPU after leaving home, so **its expectation was changed** to "the kept set never grows". The third, keyboard navigation to Tickets, failed once while several browsers ran together. It then passed 10 of 10 under load, as did the original. All three passed when re-run; the whole suite was not repeated after that last small commit. 390 px: 29 passed, 74 skipped.

## Reproduce

```bash
npm run build
node scripts/perf-audit.mjs scroll --dir . --cpu 4
node scripts/perf-visual.mjs capture --dir . --out shots --size 1440x900
```

`perf-audit.mjs` also takes `loader` (with `--cold`), `routes`, `memory` and `idle`.
