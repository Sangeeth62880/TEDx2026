# Observer story additions

## Image and gallery audit

| Place | Entry and exit treatment |
| --- | --- |
| Calibration lockup | DustImage is driven by the loader and hands off to the persistent dust field. |
| Persistent masthead lockup | The official logo is static in the masthead. The route director covers and reveals it with the destination page. |
| Hero subject | The original WebGL portrait enters on the loader’s dust map and dissolves into the About lattice. The static fallback uses DustImage and the existing loader or route cover. The depth texture and grain are renderer inputs. |
| Journey ruler and image strip | Archive photos enter through DustImage. The existing director and smear renderer carry the strip into the next section. Gap and terminal textures are generated noise. |
| Journey contact sheet and archived speaker photos | A dust cell cover opens and closes from the activating frame’s visible rectangle. DustImage resolves each visible photo from one-bit dither. The sheet returns focus to the frame. |
| Current speaker portraits | Floating previews already entered and exited through DustImage. Subject detail now uses the same exit before closing or advancing to the next portrait. |
| Team contacts and path gallery | DOM portraits use DustImage with the existing desktop resolution lens. Mobile wall photos use DustImage viewport reveals. The path uses its dust cover for both directions and holds the shared anomaly lock while it moves. |
| Tickets figure | The persistent director gathers the figure and disperses it into the footer lattice. The static fallback is a DustImage. |
| Footer lockup | The compact official mark uses DustImage on both routes. |
| Merch catalog and gallery | Product alternates now resolve and disperse through DustImage. Detail photos reveal through DustImage after the cover opens. The cover reverses on close. |
| Home, Merch, and shared route content | The root route director owns the cover and reveal. No additional WebGL context is used for the contact sheet. The 404 has no photo or gallery. |

## Screenshot critique

Reviewed the [first desktop sheet](story/desktop-first.webp) and [first mobile sheet](story/mobile-first.webp).

| Finding | Revision |
| --- | --- |
| The footer discovery label read like a separate footer status because it sat at the far edge. | Tie its position to the lattice mark. |
| The mobile count overlapped the licence at the bottom of the footer. | Reserve the safe-area space for the HUD once a discovery is present. |
| The ruler’s tiny glyph looked like a stray dot at reduced viewing scale. | Draw it with the vertical weight of a ruler tick and a short crossbar. |
| The footer mark’s target was smaller than the mobile About and ruler targets. | Match their 44 px hit areas. |
| The early opening and closing captures missed the dust edge, and mobile cells read as chunks. | Scale cell size to the viewport, quantize the wipe, and capture both directions partway through. |

## Verification

- [x] The HUD is absent before discovery. Desktop hover, mobile tap, Enter, and Space discover the three locations. Every mark has an accessible name and a visible keyboard bracket. The pressed marks and completed count survive reload. [Desktop capture](story/desktop-final.webp) · [Mobile capture](story/mobile-final.webp) · [Assertions](../../scripts/story.spec.ts)
- [x] The clean portrait appears on returning to the hero and returns to the original treatment after three seconds. Original shader and texture hashes match. Every canonical frame has SSIM 1.0 and zero changed pixels. [Golden comparison metrics](story/shader-metrics.json)
- [x] When the current venue is pending, Team flows directly into Tickets and the HUD retains 06 and 07. The countdown and both day boundaries are covered using the sourced Genesis date in the test fixture. [Assertions](../../scripts/story.spec.ts)
- [x] The archive sheet opens from the clicked frame, waits for the cover before resolving the photographs, and closes back into the same frame. Escape returns focus to that frame. Each visible image in the browser audit has a CSS transition duration of 0s. [Assertions](../../scripts/story.spec.ts)

The production `?perf` captures record the rolling frame samples for the [desktop hero](story/perf-desktop-hero.txt), [mobile hero](story/perf-mobile-hero.txt), [desktop sheet](story/perf-desktop-sheet.txt), and [mobile sheet](story/perf-mobile-sheet.txt). The tail includes load and screenshot work under software rendering. The pending venue contributes no element, ScrollTrigger, or timer.

The complete-data layout also passed in an isolated production fixture using the archived Genesis event’s date and venue. The fixture showed the countdown switch to LIVE at local midnight. [Desktop](story/venue-review-desktop.webp) · [Mobile](story/venue-review-mobile.webp)

The initial full production run reported 73 passed, 65 skipped, and 9 failures. The final serial regression run passed 31 checks with 2 project-specific skips, including every failing case from the initial run. The workspace production build and the canonical shader comparison passed.
