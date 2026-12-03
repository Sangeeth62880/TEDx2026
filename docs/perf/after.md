# Production re-measurement

The 3% slow-frame threshold remains open. The production harness ran on Chromium with SwiftShader at 1440 × 900. The baseline was built from the untouched repository snapshot. Both runs dispatched wheel commands every 16 ms and traversed the page at 120 and 360 px per command in both directions.

| Metric | Before | After |
| --- | ---: | ---: |
| rAF p50 | 66.6 ms | 16.7 ms |
| rAF p95 | 150.0 ms | 50.0 ms |
| Frames above 20 ms | 96.3% | 12.1% |
| Long tasks above 50 ms during scroll | 0 | 0 |
| Long animation frames during scroll | 96 | 18 |
| Stuck points | 0 | 0 |
| Consecutive frames behind the latest pointer position | 45 | 0 |
| Quality tier at end of run | HIGH | LOW |

| After pass | scrollY start → end | Commands sent | Wheel events observed | Median dispatch gap |
| --- | ---: | ---: | ---: | ---: |
| normal down | 0 → 9122 | 80 | 53 | 16.0 ms |
| normal up | 9122 → 2 | 80 | 50 | 16.1 ms |
| 3x down | 2 → 9122 | 29 | 29 | 16.4 ms |
| 3x up | 9122 → 2 | 29 | 25 | 16.0 ms |

The page limit was 9124 px. Chromium coalesced some wheel input under load. The raw report includes command timestamps and browser arrivals. A stuck point requires at least two wheel arrivals while the page stays at the same interior scroll position for at least 100 ms. Boundary input pointing past the page edge is excluded. Cursor samples compare the applied crosshair translation with the latest synthetic pointer event at the browser’s next frame callback.

The largest attributed main-thread function call was 7.05 ms before and 21.82 ms after. The remaining slow frames were observed in journey (10), footer (10), tickets (5), team (5), hero (4), store (3), speakers (3), about (1). SwiftShader runs the shaders on the CPU. Its wall-clock frame timing reflects renderer and compositor backpressure on this host. Open `/?perf` on your own machine and press P to toggle the panel. Use `?perf&quality=high` to inspect HIGH directly.

## Overlay and visual checks

- The isolated overlay audit recorded 1 browser RAF callback per frame after startup, toggled the panel off and on, and forced all three quality levels. The displayed overlay JavaScript cost peaked at 0.007 ms per frame across the three sampled averages. The panel rewrites its text at most four times per second. The readout counts submitted WebGL calls and triangles directly from the project’s native WebGL renderers.
- The forced-HIGH images at 1440 × 900 and 390 × 844 retain the hero’s subject, smear, grain and overlap, the About lattice and the Team layout. The visible changes are the outlined raw-input cursor and the required TBA labels. Team’s production screenshots cover the empty roster. The snapshots also sample different moments of the navigation and Store scanline transitions. The isolated reference comparison matched every shader sample pixel for pixel. [Golden frame metrics](hero-golden.json)
- `before.json` and `after.json` contain rAF samples, input events, long tasks and long animation frames with browser script attribution, and timestamp-matched main-thread events from `devtools.timeline`. The baseline’s ten highest-cost entries are in [before.md](before.md). The shader images are in [high-comparison.jpg](high-comparison.jpg), with the overlay audit in [overlay.json](overlay.json).

## Quality controls

| Tier | Shared drawing-buffer DPR cap | Hero buffer scale | Dust budget | Section WebGL canvases |
| --- | ---: | ---: | ---: | --- |
| HIGH | Existing device cap, up to 2 | 100% | 100% | On |
| MID | 1.25 | 75% | 75% | Off |
| LOW | 0.65 | 50% | 56.25% | Off |

The device cap still applies where it is lower. A trailing p95 above 20 ms for two seconds steps down one tier, and the browser session retains that tier. Pass `?quality=high`, `?quality=mid` or `?quality=low` to hold a specific tier.

## Reproduce

Use Node 24 and Playwright Chromium. Build with `npm run build`, serve with `npm run start -- --hostname 127.0.0.1 --port 3111`, then run `node scripts/perf-scroll.ts after`. The script accepts `before` to record a pristine build and `PERF_URL` to use another local port. Each stage writes its JSON and captures under `docs/perf`.
