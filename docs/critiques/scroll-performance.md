# Scroll performance critique

## Visual review

1. The blended crosshair lost contrast over the moving figure. The solid ivory crosshair now has a dark outline. The overlay capture shows the stage running over the same hero composition.
2. The viewport-sized cursor trail used a large transparent surface for a handful of grains. The replacement confines up to 24 grains to their small shared drawing bounds.
3. The first renderer pass left About’s peripheral crosses parked after a HUD cue. Drawing now samples the active anomaly state so lattice drift resumes. The observer test checks both the stable near field and changing periphery.
4. Team’s pending tile exposed an internal content marker. The tile and caption use the muted mono TBA treatment. Production has no populated Team roster, so the public captures exercise the empty state.
5. In the first Team comparison a Store scanline crossed the empty tile at different heights between captures. The paired Team captures let the sweep settle before sampling. The live scanline still belongs to the Store transition.

## Acceptance evidence

The [trace comparison](../perf/after.md) records the full scroll, both directions and both speeds, dispatch intervals, long tasks and cursor latency. The [1440 × 900 and 390 × 844 comparison](../perf/high-comparison.jpg) contains the Hero, About and Team views. The separate [first hero frame](../perf/after-1440-hero.png) and [hero frame 600 ms later](../perf/after-1440-hero-later.png) capture the motion.

| Acceptance | Result | Evidence |
| --- | --- | --- |
| Four complete passes, no stuck points | Pass | [Frame and wheel log](../perf/after.json) |
| Zero long tasks in steady scroll | Pass, 0 measured | [Long-task trace](../perf/after.json) |
| Fewer than 3% of frames above 20 ms | Open, 12.1% on SwiftShader | [Before and after](../perf/after.md) |
| Cursor within one frame | Pass, 0 measured | [Pointer and frame samples](../perf/after.json) |
| HIGH hero, About and Team appearance | Pass for the production content | [Paired captures](../perf/high-comparison.jpg) |
| Master RAF and overlay below 0.2 ms/frame | Pass | [Overlay audit](../perf/overlay.json) |

Production verification passed 54 applicable tests across Chromium’s 1440, 1920 and 390 projects, with 60 project or environment skips. The isolated shader laboratory passed the original golden comparison. [Shader metrics](../perf/hero-golden.json)
The isolated fine-pointer test also passed the bracket lock, caption and pooled trail checks.
