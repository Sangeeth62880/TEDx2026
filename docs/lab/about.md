# Phase 3 · About photograph

The copy-first layout uses one large image alongside a short introduction on desktop and below the introduction on mobile. The lab used a neutral geometric image to compare the photo treatments without substituting event photography.

| Treatment | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Clean photo | 5 | 2 | 5 | 5 | 5 |
| Whole-photo offset | 4 | 3 | 5 | 4 | 5 |
| Initial wider split, 12 px shift | 3 | 5 | 5 | 3 | 4 |
| Refined narrow split, 7 px desktop and 5 px mobile | 5 | 5 | 5 | 5 | 4 |

The whole-photo offset pulled the image off its caption. The first split cut too far into the composition on mobile. The refined seam moves only the right edge and leaves the stage focal point and copy alone. CSS handles the movement. A one-shot IntersectionObserver triggers the shift, and the final still is available before hydration, with JavaScript disabled, and under reduced motion. Two clipped image layers share the URL and crop. Assistive technology receives one image and its caption.

[Variant contact sheet](about/contact-sheet.jpg) · [Before, during, and after](about/seam-frames.jpg)

Playwright checked 390, 1440, and 1920 pixels. All layouts stayed within the viewport. The image was exposed once in the accessibility tree, and the seam stayed settled after scrolling away and back. The reduced-motion and JavaScript-off comparisons showed the same settled crop. The public section is conditional on approved content. The introduction and archival image are pending in [the content checklist](../CONTENT.md).
