# Continuous Team overlay scroll

## Interaction critique

1. Mandatory mobile snapping pulled short swipes to the nearest portrait. The native touch rail now keeps the actual swipe position.
2. A GSAP tween made desktop wheel input keep moving after a small single scroll. Vertical wheel deltas now move the native rail directly.
3. The desktop rail translated its content in JavaScript. Native horizontal wheel events and trackpad input now move the browser’s scroll container.
4. Drag release added an inertia tween that could carry the path beyond the intended position. The rail now stays at the last dragged position.
5. The resize handler centered the nearest member. It now retains the fractional position between members.

## Acceptance

- [x] **View the Team** opens the horizontal rail. It crosses and settles between members at 1440×900 and 390×844. [Desktop between members](team-continuous-scroll/1440-between.jpg) · [Mobile between members](team-continuous-scroll/390-between.jpg)
- [x] Desktop wheel and drag deltas add directly to the native position. The mobile swipe offset stays fixed after release. [Desktop settled](team-continuous-scroll/1440-settled.jpg) · [Mobile settled](team-continuous-scroll/390-settled.jpg)
- [x] The overlay leaves page scroll at the same offset while open and after close in both sizes. [Browser measurements](team-continuous-scroll/checks.json)

`npm run verify` reported 68 passing cases, 60 configured skips, and one 1440 px navigation test that timed out while waiting for the HUD label to settle. Every Team case passed. The navigation test passed on an isolated rerun.
