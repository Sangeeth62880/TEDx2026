---
name: awwwards-motion
description: Implement smooth scroll, scroll-linked animation, hover interactions, magnetic/cursor effects and page transitions with GSAP + Lenis, tuned for a dark cinematic anomaly theme.
---

# Rules
- One Lenis instance, synced to GSAP ticker; ScrollTrigger uses Lenis scroll position. Clean up on unmount.
- Easing: power4.out / expo.out for reveals, custom cubic-bezier(0.76, 0, 0.24, 1) for transitions. Durations 0.6-1.2s. No bounce.
- Text reveals: split by line/word (SplitText or own splitter), masked, staggered. Never animate whole paragraphs.
- Images: clip-path or mask reveals on enter, subtle parallax (max 8-12%), hover = slight scale + displacement/grain/duotone shift (anomaly), never a plain zoom only.
- Cursor: small dot + ring on desktop only, state changes on links/images ("View", "Drag"), hidden on touch.
- Buttons: magnetic pull (max ~12px), fill-wipe on hover, text swap roll. Must remain usable by keyboard.
- Use transform/opacity only. will-change sparingly. Kill ScrollTriggers on route change.
- Provide reduced-motion branch for each animation (instant or simple fade).
- Measure: record a Performance trace or FPS check on the hero and gallery after implementing.