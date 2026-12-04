# Cinematic loader review

## Asset progress

The old readout followed the three image requests and loaded fonts. The animation waited for the renderer and fonts, then calculated elapsed time separately. A warm cache removed the wait ahead of the animation. The selected animation duration stayed fixed for that visit.

The new master keeps its fixed beats after the 0.6-second black opening. Critical assets may extend that opening. The counter advances with available loading progress during the wait, then follows the slower of elapsed and timeline progress to 100 at the hold.

## Repeat visits

This was the main cause of the one-second reloads. The same session flag applied in development and production, and the old loader selected a hard-coded 1,200 ms replay. It wrote the flag on completion or immediate Skip. The new replay scales the 6.4-second sequence to 2.8 seconds, and the flag records a completed uninterrupted run. Touch viewports now run the loader on entry.

## Units and particle delay

The old clock converted elapsed milliseconds to a fraction before mapping that fraction onto 4.2 seconds of beats. This was intentional and made every particular beat much shorter on repeat. The shader's normalized stagger applied within each leg. The new GSAP master uses absolute seconds and supplies each leg's progress to the existing cubic particle interpolation.

## Scroll, pointer, and Skip

Desktop scroll and pointer input had no path to completion. Touch-first mode bypassed the loader and used those events to activate WebGL. The separate desktop Skip button was available immediately and cut to the hero. Skip now waits until at least 1.5 seconds, settles the current particles for 0.5 seconds, and runs the speckle hand-off. Normal completion and Skip share the same guarded release of the native scroll lock and Lenis.

## Visual critique and revisions

| First pass | Revision and evidence |
| --- | --- |
| Ambient dust at 1.5 seconds was too dim to separate from the black opening. | Raised the ambient dust opacity as it moves into the gather. [1.5 s](loader/1440/1500.png) |
| Dust spread equally from corner to corner and read as a generic star field. | Started from a shallow warped field with curl drift that subsides as particles gather. [1.5 s](loader/1440/1500.png), [2.6 s](loader/1440/2600.png) |
| The bitmap lingered over the leading edge of dispersal, flattening the red dust. | Cleared the lockup's shared speckle mask by 4.38 seconds, then let the sampled particles carry the rest of the dispersal. [4.4 s](loader/1440/4400.png) |
| The HUD and Skip felt detached from one another at the lower edge. | Tightened their vertical spacing and reserved space for the mobile safe area. [Mobile at 1.5 s](loader/390/1500.png) |
| The nav drop was obscured by a second opacity fade. | Let the masthead enter vertically while the title resolves in horizontal slices. [6.1 s](loader/1440/6100.png), [6.5 s](loader/1440/6500.png) |

## Acceptance evidence

- [x] Logo readable by 2.6 seconds and settled at 3.3 seconds. The counter is 100 at the hold. Pixel comparison confirms that the 100 ms slice restores the same held frame. [Desktop mask check](loader/1440/continuity.json) · [Mobile mask check](loader/390/continuity.json)
- [x] The head and shoulders read at 5.6 seconds at both widths. The shader's existing speckle threshold takes over through 6.4 seconds. The maximum mean per-channel difference stayed below the 0.025 threshold in all four adjacent hand-off comparisons. [Desktop at 5.6 s](loader/1440/5600.png) · [Mobile at 5.6 s](loader/390/5600.png) · [Desktop at 6.1 s](loader/1440/6100.png) · [Mobile at 6.1 s](loader/390/6100.png)
- [x] Skip collects the visible dust over 0.5 seconds, then reveals the hero over 0.4 seconds. Scrolling remains locked during both parts and works afterwards. [Desktop Skip midway](loader/1440/skip-gather.png) · [Mobile Skip midway](loader/390/skip-gather.png)
- [x] Reduced motion uses a 1.2-second logo-to-hero fade and draws zero particles. [Desktop at 0.6 s](loader/1440/reduced-600.png) · [Mobile at 0.6 s](loader/390/reduced-600.png)
- [x] `?loader=full` forces the first run, `?loader=slow` runs at half speed, and `?loader=hold` stops on the clean logo. **L** toggles the beat and elapsed-time display. [Browser checks](../../scripts/loader.spec.ts)

The full-mode harness captures 0.0, 0.6, 1.5, 2.6, 3.3, 3.8, 4.4, 5.0, 5.6, 6.1 and 6.5 seconds at 1440 × 900 and 390 × 844. It also captures the slice, the Skip threshold and the two hand-off boundaries. [Desktop frames](loader/1440/) · [Mobile frames](loader/390/)

## Production timing

Measured from first contentful paint to scroll release in a serial Chromium run against `next build && next start`, using the configured ANGLE SwiftShader flags.

| Viewport | Cold first visit | Warm first visit | Repeat |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 6.407 s | 6.406 s | 2.806 s |
| 390 × 844 | 6.409 s | 6.406 s | 2.806 s |

- [x] Cold and warm full runs meet 6.4 s ± 0.2 s at both widths. Repeat meets 2.8 s and stays above 2.5 s. Every timed run records one Lenis release and verifies scrolling afterwards. [Desktop timings](loader/1440/timing.json) · [Mobile timings](loader/390/timing.json)
- [x] A blocked depth request keeps the screen black beyond the nominal opening. After it completes, the harness checks the full 5.8-second remaining sequence and ignores initial pointer or scroll input. [Browser checks](../../scripts/loader.spec.ts)

The serial check enforces the raw wall-clock tolerance. The regular suite also measures time spent waiting at the gate. On a contended test host, that wait can extend the total by design and leaves the subsequent beats intact.

```sh
npm run build
TEDX_LOADER_STRICT_WALL_CLOCK=1 TEDX_PLAYWRIGHT_SERVER=production npx playwright test loader.spec.ts --project=1440 --project=390 --workers=1
```

The final production suite passed 64 tests with 47 skips. The desktop repeat took 3.10 s during that concurrent run, including 0.29 s of additional black asset wait. The post-gate sequence still took 2.55 s against a 2.54 s target. [Verification output](loader/verification.txt)
