# Optional Team wall and path

## Critique and fixes

1. The first overlay preview let tall originals spill into its toolbar. Every portrait now occupies an explicit 4:5 crop, with room for the counter and bottom controls. [Draft path](team-optional/draft-1440-overlay.jpg) · [Final start](team-optional/path-0-centre.jpg)
2. The first mobile contact sheet sat far below the main action and used less of the available frame. The denser three-column strip sits closer to the action and fits all 28 people within Team’s single viewport. [Draft mobile](team-optional/draft-390-wall.jpg) · [Final mobile wall](team-optional/390-wall.jpg)
3. Clicking a photo made the background wall flash to a sharp grayscale grid. The final wall holds its last lens frame under the opening wipe and resumes after close. [Wall focus](team-optional/1440-wall-hover.jpg) · [Opening frame](team-optional/open-300.jpg)
4. The free-standing caption could spill beyond the wall’s last column. Captions now open inward at the ends of the desktop rows and the mobile columns. [Wall focus](team-optional/1440-wall-hover.jpg) · [Mobile tap](team-optional/390-wall-tap.jpg)
5. The first square wipe could overrun its frame budget in software Chromium. The full-screen clip now joins the cell rows into a stepped outline and releases the layer at a fixed time. The click origin still drives each cell’s radial delay. [Wipe frames](#opening-wipe)
6. Dragging moved the path but could also leave focus on the document body. The overlay keeps keyboard input through drag and restores the initiating control on close. [Navigation and focus checks](team-optional/checks.json)

## Wall and path

- [Desktop entry](team-optional/1440-wall-entry.jpg) · [Rest](team-optional/1440-wall-rest.jpg) · [Hover resolves photo and name](team-optional/1440-wall-hover.jpg)
- [Mobile wall](team-optional/390-wall.jpg) · [Tap resolve](team-optional/390-wall-tap.jpg) · [Native swipe on the path](team-optional/390-overlay.jpg)
- [Reduced-motion wall](team-optional/390-reduced-wall.jpg) · [Reduced-motion overlay](team-optional/390-reduced-overlay.jpg)

| Path travel | Cursor over the photograph nearest the centre | Cursor at the right edge |
| --- | --- | --- |
| 0% | [Centre](team-optional/path-0-centre.jpg) | [Edge](team-optional/path-0-edge.jpg) |
| 50% | [Centre](team-optional/path-50-centre.jpg) | [Edge](team-optional/path-50-edge.jpg) |
| 100% | [Centre](team-optional/path-100-centre.jpg) | [Edge](team-optional/path-100-edge.jpg) |

## Opening wipe

Playwright captures requested at [0 ms](team-optional/open-0.jpg), [150 ms](team-optional/open-150.jpg), [300 ms](team-optional/open-300.jpg), [500 ms](team-optional/open-500.jpg), and [700 ms](team-optional/open-700.jpg). The wipe finished in **525 ms** in the timed production run. Separate captures preserve intermediate and settled paints. The trace includes the screenshot request and return times. [Wipe timing](team-optional/wipe-captures.json) · [Browser measurements](team-optional/checks.json)

## Acceptance

- [x] Team occupies 900 px at 1440×900 and 844 px at 390×844. The full entry-to-exit passage is **2.00 viewport heights** at both sizes. The root had zero horizontal overflow, and the team section had zero ScrollTriggers and zero pin spacers. [Browser measurements](team-optional/checks.json)
- [x] The wall enters with coarse pixelation. The hovered tile exposes a sharp grayscale portrait and settles its real name and role. A touch tap resolves the portrait briefly before it opens the selected member. [Wall captures](#wall-and-path)
- [x] The overlay opens at the activated member. Wheel, horizontal wheel, drag, arrows, PageUp/PageDown, Home/End, previous and next controls, the minimap, and mobile swipe move the path while the page stays fixed. [Navigation measurements](team-optional/checks.json)
- [x] Esc and Back close the overlay. The clicked tile receives focus again and the page returns to the exact saved offset. A member hash opened its named member directly. [Navigation and restoration measurements](team-optional/checks.json)
- [x] Ten repeat opens each allocated one atlas texture and one shader program. Both returned to zero after every close. This renderer uses vertex IDs so it allocates zero geometry buffers and vertex arrays. ScrollTrigger stayed at 11 throughout. [Resource lifecycle](team-optional/checks.json)
- [x] The full-page harness first opened and closed Team, then reached both ends of the page on normal and fast wheel passes. It found zero stuck points. Automatic quality fell to LOW during that separate whole-page stress run. [Harness summary](team-optional/page-scroll.json)

## Production performance

The 1440×900 section audit used `next build`, `next start`, SwiftShader, and `?perf&quality=high`. Each timed pass scrolled from the top edge entering the viewport to the bottom edge leaving it. Across three runs, median p95 was **16.8 ms pinned and 16.7 ms with the optional wall**. The optional wall’s rolling overlay p95s were 19, 18, and 17 ms. Team’s cached portrait geometry recorded zero `getBoundingClientRect` calls in the timed passes. [Pinned baseline](team-optional/pinned-baseline.json) · [Optional wall measurements](team-optional/checks.json)

## Playwright suite

`npm run verify` built and type-checked production, then reported 68 passing cases, 60 configured skips, and one 1920 px About test that timed out waiting for calibration to unmount. All Team cases passed. The About case passed in isolation on the same production build.
