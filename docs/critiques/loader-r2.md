# Loader round two

Line references in the diagnosis point to the implementation at `ea6501b`.

## 1. Reload and startup timing

- `src/components/Loader.tsx:11–14,40–43,107–109` stores `tedxcusat:calibrated` and switches subsequent loads in the tab to a 2.8-second sequence. Its duration multiplier applies to every beat. `full` and `hold` override the stored flag and `slow` applies a separate scale.
- `src/components/Loader.tsx:44–55,124–162` starts measuring at first contentful paint, then waits independently for fonts, the lockup and the renderer. Readiness can extend the visible black opening because it moves the point from which the body of the sequence runs. The navigation entry is only used to compare paths. There is no reload-type conditional or loader clock in localStorage.
- `src/components/Loader.tsx:112–166` drives the paused master from `performance.now()`. `src/lib/scroll.ts:58` disables GSAP lag smoothing for the shared ticker. The ticker schedules paints and can drop frames on a busy CPU, while the repeat multiplier and gate determine the elapsed timeline.
- `src/components/HeroCanvas.tsx:24–26,100–103` mounts the loader whenever the home pathname is active. Returning to home through the App Router remounts it. The performance scripts also inject the old session flag.

## 2. Logo-to-figure hand-off

- `src/gl/DustDirector.ts:100–120` registers the loader figure from the source portrait and depth images, and routes the logo through a separate plume target. `src/gl/targets/index.ts:18–40` uses depth as its coverage mask and raw portrait luminance for density. The sampler never sees the shaded smear, edge or tone of the composited hero.
- `src/gl/shaders/dust.vert:39–44` colours the gathering points with a fixed off-white/red tint. `src/components/Loader.tsx:66–68,170–193` completes the figure gather before bringing in the real shader. Those sequential operations create the flat intermediate silhouette.

## 3. First-paint flash

- `app/layout.tsx:19–21` emits page content with no server-rendered, blocking overlay or pre-paint loading state. `src/components/HeroCanvas.tsx:25–31,100–103` relies on a pathname-dependent client subtree for the calibration overlay, with an explicit mount delay in development.
- `app/foundation.module.css:49,258–265` only hides the static portrait and headline once runtime canvas and calibration selectors match. `src/components/site-header.module.css:66–73` applies the same dependency to the header. The initial page can paint while those selectors still fail to match, and there is no BFCache-specific path.


## Visual review

| Observation | Change |
| --- | --- |
| The initial frame depended on the client mount and could expose the static portrait. | Added an inline head guard and server-rendered status. The canvas stays transparent while the renderer and fonts prepare. |
| The black opening could feel cut off on reload. | Removed the stored replay clock. The fixed 0.6-second opening begins once the active sequence becomes visible. |
| The lockup lingered at the start of dispersal in the first pass. | Shortened the spatial launch delay while keeping cubic easing, so the mark loses its shape during a direct flight. |
| The near-white intermediate silhouette flattened the figure. | Loaded the actual composited RGBA into the dust shader and blended the sampled colour as each particle travelled. |
| The first revision finished its visible reveal before the lower shoulder dust had done much work. | Extended the arrival wave through the shoulder area and held a sparse, alpha-weighted tail for the settling beat. |

## Flight, alignment, and the resting shader

- [x] The 12-frame screencast sheet and the 100 ms samples show one direct path from the lockup into the coloured figure. The coverage/redness plot found no qualifying flat-silhouette plateau. The sheet labels the requested sample times. Actual compositor timestamps are recorded in the metrics. [Contact sheet](loader-r2/contact-sheet.png) · [Coverage and redness plot](loader-r2/flight.svg)
- [x] The pre-handoff composite at 6.177 s matched the offscreen hero look with 0.943 luminance SSIM. Both image registration and the measured plane rect reported 0 px of movement. This comparison uses the overlap image as displayed. At this instant the specified arrival fade has already attenuated the dust in most regions. [Flight metrics](loader-r2/flight.json)
- [x] Each of the seven canonical hero comparisons reported SSIM 1.0 and zero changed pixels in reveal mode 0. [Earlier resting frame](P2/golden/t2.png) · [Resting frame with the hooks](loader-r2/hero-after.png) · [Golden metrics](loader-r2/golden-metrics.json)
- [x] The mobile regression harness and reduced-motion branch pass. The 1.2-second branch makes no point draws. [Mobile frames](loader-r2/mobile.png)

## Flash and timing protocol

The server's status is visible while assets load. The timed status starts with the GSAP playhead at zero. The nav starts to drop at 6.2 seconds and scrolling releases at 6.4 seconds. Both clocks are recorded because delaying the start necessarily lengthens the time measured from the server's first paint.

Chromium used `Page.startScreencast` with `everyNthFrame=1`. A test-only document stamp distinguishes the committed page from stale compositor frames of the previous document. Every frame delivered before the hand-off is checked for early red pixels before dust starts and off-white text outside the figure plane. The per-frame page visibility probe covers the full title area, and a separate WebGL probe checks for shader draws to the screen before the 4.9-second arrival beat. Intended logo and dust pixels during the sequence are excluded from the flash count. The first 40 captures per profile are archived as WebP; the original PNGs remain under `test-results/loader-r2`.

The back/forward capture was flash-free after a new-document return. Chromium reported `BackForwardCacheDisabledForDelegate` in this automation run. The test also sent the persisted `pageshow` event while the loader was held, and checked that the page resumed directly. A separate same-document pathname round trip did not replay the loader. [History evidence](loader-r2/history.json)

| Profile | Server paint to nav | Active loader to nav | Active loader to scroll release | Protected CDP frames | Early page or shader draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold load | 6.903 s | 6.201 s | 6.407 s | 113 | 0 |
| Warm load | 6.891 s | 6.201 s | 6.409 s | 128 | 0 |
| Reload | 6.820 s | 6.200 s | 6.408 s | 114 | 0 |
| Hard reload with cache disabled | 6.851 s | 6.202 s | 6.412 s | 104 | 0 |
| CPU throttled 4× | 7.741 s | 6.202 s | 6.433 s | 112 | 0 |
| Slow 4G | 10.193 s | 6.201 s | 6.412 s | 108 | 0 |

- [x] The active nav start and scroll release meet the ±150 ms tolerance on all six profiles. Each run releases Lenis once. Slow 4G used 150 ms latency, 1.6 Mbps down, and 750 kbps up. [Timing and pixel counts](loader-r2/profiles.json)
- [x] The six protected windows reported zero premature red pixels before the dust, zero detected headline whites, and zero early page or hero draws. The back/forward row separately reported zero early red and headline pixels. [First 40 frames per profile](loader-r2/first-40-frames.zip)
- [ ] The raw time from the server's first visible status to nav drop is not the same for all profiles. The longest measured raw run included 3.992 seconds of asset wait before the fixed timeline, as required by the readiness gate.

The production suite passed 63 tests with 54 skips. The CPU/network screencast profile suite passed separately in one worker to avoid contention from the other SwiftShader runs. The canonical hero golden test also passed. [Verification output](loader-r2/verification.txt)
