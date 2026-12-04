# DustImage and About plates

## Visual review

| Finding | Adjustment |
| --- | --- |
| The archive images rendered upside down in the first WebGL review. | Isolated the photo upload's flip setting from the hero's texture state. [Before](dust-image/review-inverted.webp) · [After](dust-image/transition-1.webp) |
| The 2019 centre crop squeezed the speaker against the right edge. | Registered that asset's focal point to the right for the 5:4 crop. [2019 plate](dust-image/transition-0.webp) |
| The first incoming stamp appeared uniformly across the plate and read as a checkerboard wipe. | Started the deposition at the lattice-facing edges and progressed towards the centre. [Flight](dust-image/transition-0.4.webp) · [Stamp](dust-image/transition-0.6.webp) |
| The statement wrapped tightly and the caption hugged the lower hairline. | Reduced the statement's desktop size and increased the caption inset. [Desktop plate](dust-image/lens-outside.webp) |
| On touch, the renderer briefly treated the first plate's coordinates as sticky after it had scrolled out. | Applied pin offsets only to a sticky panel and recaptured the second in-flow photo. [Mobile layout](dust-image/mobile.webp) · [Mobile advance](dust-image/mobile-next.webp) |

## Acceptance

- [x] The desktop plate is mounted on the persistent WebGL canvas. Crosses travel into the 10 px stamp grid and return to the lattice. [0.0](dust-image/transition-0.webp) · [0.2](dust-image/transition-0.2.webp) · [0.4](dust-image/transition-0.4.webp) · [0.6](dust-image/transition-0.6.webp) · [0.8](dust-image/transition-0.8.webp) · [1.0](dust-image/transition-1.webp)
- [x] Duotone at rest and true colour under the observer. The browser check compares a 70 × 70 px crop at the cursor. [Outside the lens](dust-image/lens-outside.webp) · [Inside the lens](dust-image/lens-inside.webp)
- [x] Facts sit within the statement column and above the HUD. The mobile plate stays in flow and advances by scroll or swipe. Reduced motion uses native colour with PREV / NEXT. [1440 px](dust-image/lens-outside.webp) · [1920 px](dust-image/wide.webp) · [Mobile](dust-image/mobile.webp) · [Reduced motion](dust-image/reduced.webp)
- [x] One quad per visible photograph. Journey, the contact sheet and Team use the same stage. Plain-image fallback and raw TODO checks pass. [Contact sheet](dust-image/contact-sheet.webp) · [Team](dust-image/team.webp) · [Performance](dust-image/perf.txt) · [Browser results](dust-image/verify.txt)

The archive provides five attributed edition photos. The Genesis slot displays TBA until a photo can be attributed. The six-phase sequence uses the transition from 2019 to 2021.

The isolated 1440 × 900 production run at High reported 2 total draws throughout, including 1 media draw. Frame time at p95 was 18 ms at rest and 17 ms during lattice flight and the dither hold. The facts ended 176 px above the HUD. [Raw performance and geometry samples](dust-image/perf.txt)
