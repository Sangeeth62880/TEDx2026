# ANOMALY design decisions

## P0 — Foundations

[PLAN.md](PLAN.md) defines the visual system and phase order. This phase establishes the App Router, the content schema, the typography and the verification tools. The home route is a static registration frame for the approved subject. P1 establishes the observer store. P2 mounts the persistent canvas and ports the reference shader.

### Typography

**Anybody + Host Grotesk + Geist Mono.** The [type lab captures](critiques/P0/final/) compare every display, body and mono pairing using the event title, About statement, date placeholder and Tickets label.

| Role and face | ANOMALY fit | Legibility | Character | Performance | Latin WOFF2 | Observation |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Display · Anybody** | 5 | 5 | 5 | 4 | 56,860 B | Broad straight strokes and an open O survive the width change. The heavy A and M hold their shape where the portrait crosses the title. |
| Display · Bricolage Grotesque | 4 | 5 | 5 | 2 | 78,172 B | The strongest mixed-case character. The uppercase specimen stayed compact within its width range. |
| Display · Unbounded | 4 | 4 | 4 | 4 | 50,892 B | Its broad, rounded capitals produce a solid line. At the common test size the Y reached the frame. |
| Display · Syne | 4 | 3 | 5 | 5 | 34,560 B | The extended O and M have a distinct silhouette. The mobile fit needs a smaller point size, and the supplied font varies width only as part of its weight design. |
| **Body · Host Grotesk** | 5 | 5 | 4 | 5 | 20,196 B | The open counters in the actual About copy stay clear at 16px. The calm sentence texture gives the headline room. |
| Body · Instrument Sans | 4 | 5 | 4 | 4 | 29,904 B | A clear paragraph with a more compact word rhythm in the lab. |
| Body · Geist | 4 | 5 | 3 | 4 | 29,288 B | Clear letterforms and an even paragraph texture, similar in tone to the mono specimen. |
| **Mono · Geist Mono** | 5 | 5 | 4 | 5 | 23,108 B | The date and subject labels stay crisp at 14px, with enough space around the zeros and punctuation. |
| Mono · JetBrains Mono | 4 | 5 | 4 | 3 | 40,480 B | The taller forms read well but put more visual weight on the small labels. |

Scores are relative within each role on a 1–5 scale. Performance scores use the measured Latin file size. Visual scores come from the browser captures. Syne and Unbounded retain their original glyph proportions at a lower specimen size so the complete word fits within the ruler. Anybody starts at width 112 and tests width 124. Bricolage tests 88 to 100. Unbounded and Syne expose a weight axis and have a disabled width control.

The three production faces total **100,164 bytes** as compressed Latin WOFF2 files. The root layout loads them through `next/font/local` with preload enabled. The other six faces are local to the unlinked lab and declare `preload: false`. Each Google Fonts Latin subset is vendored with its matching SIL Open Font License 1.1 notice. The width toggle transitions only on demand. Reduced-motion mode sets the target width immediately.

- Anybody v13, 100–900 weight and 50–150 width. [Latin WOFF2](https://fonts.gstatic.com/s/anybody/v13/VuJxdNvK2Ib2ppdWSKHdOaNkaRs.woff2) · [OFL 1.1](../src/fonts/anybody-OFL.txt)
- Host Grotesk v5, 300–800 weight. [Latin WOFF2](https://fonts.gstatic.com/s/hostgrotesk/v5/co3BmWBnlCJ3U42vbbfdwMjZpFjmw07Arg.woff2) · [OFL 1.1](../src/fonts/host-grotesk-OFL.txt)
- Geist Mono v6, 100–900 weight. [Latin WOFF2](https://fonts.gstatic.com/s/geistmono/v6/or3nQ6H-1_WfwkMZI_qYFrcdmhHkjko.woff2) · [OFL 1.1](../src/fonts/geist-mono-OFL.txt)

### Colour, grid and assets

The CSS palette uses the eight values in PLAN §3. The 12-column frame has 48px desktop and 20px mobile gutters. The ticket specimen uses black label ink on the prescribed red fill for 4.58:1 contrast against the 4.5:1 threshold for 12px text.

The repository contains the approved 2326 × 1290 alpha WebP and a 660 × 160 transparent PNG lockup. The PNG is the logo asset available in the checkout and its Git history. The P0 frame uses it as supplied. The asset metadata lives with the approved copy.

The existing shader and its driver are pinned to reference commit `60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0` for the P2 port. [Reference shader](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/shader/HeroShader.js) · [Reference driver](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/main.js)

The archive splits the supplied edition labels at their first colon where one is present. Booking status remains `TODO:` until an organiser supplies one of `soon`, `open` or `soldout`. The date, venue, ticket URL, edition photos and social links use the same placeholder. Speakers, team and merch use empty typed collections until there are confirmed records.

### Local checks

- `npm run dev` starts the site. The internal labs are at `/lab/type` and `/lab/tokens`.
- `npm run verify` builds, type-checks and exercises the production server in Playwright.
- `npm run shots` captures 1440×900, 1920×1080 and 390×844. It saves the matrix at 1440px. Set `TEDX_SHOTS_DIR` to an evidence directory.
- `npm run frames -- http://localhost:3000/lab/type --count 6 --interval 100 --out test-results/type-frames` saves timestamped PNGs. The interval is in milliseconds. Both Playwright commands use the same Chromium SwiftShader flags.

[Phase critique and acceptance evidence](critiques/P0.md)

## P1 — Global motion

The reusable `GlobalMotion` layer is mounted in the unlinked `/lab/global` route for this phase. The lab uses a calibration target and test controls from `src/content/content.ts`. The existing home page continues as the P0 registration frame.

**Clock and inputs.** One Lenis instance drives native page scroll. Its RAF runs on the GSAP ticker, and each Lenis scroll event updates ScrollTrigger against the same window scroller. `useScrollVelocity()` returns signed pixels per second with 90 ms exponential smoothing. The observer lerps viewport coordinates by 0.18 each frame and exposes normalized top-left UVs and velocity in pixels per second. Touch keeps the last tap position and lets its velocity decay. Coarse-pointer scrolling stays native. Reduced motion uses instant anchor movement. [Lenis ScrollTrigger integration](https://github.com/darkroomengineering/lenis#gsap-scrolltrigger)

**Pointer and HUD.** The crosshair is 9px with difference blending. Four independently translated corners track the target bounds and settle with `expo.out` in 0.35 s. The media label sits above the frame, clear of the coordinate readout. A single 2D canvas reuses 40 dust particles and clears after the last 600 ms lifetime. The HUD uses the section crossing the viewport centre. Its even-numbered counter and edge tick sample scroll at 12 Hz, with only the section label shown at narrow widths.

**Controls and text.** The primary uses a CSS clip path with crisp 12px rectangular cells. A distance field assigns each cell’s drop time within 250 ms and has up to 80 ms of jitter. Two registered copies of the label keep the dark text inside remaining red cells and the red text inside cleared cells. The button surface moves by up to 10px inside a fixed hitbox. The 80 ms press dispatches `dust:burst` for the future DustDirector. TextLink’s eight segments keep fixed layout tracks throughout the shift. NavLink, Decrypt and the HUD share a scrambler, with a stable accessible label for interactive controls. SliceReveal and WrongLetter use one-shot scroll triggers. WordScrub holds its scroll-derived opacity between updates.

One shared motion slot arbitrates transient anomalies. Direct controls take precedence over reveals, scroll scrubs and HUD text. A displaced effect settles immediately. Cursor geometry remains an input cue and the dust clears while a transient anomaly is active. Reduced motion turns the cursor and dust off, holds the frame counter, and keeps text fully readable. Controls retain their focus affordances.

[Phase critique and verification evidence](critiques/P1.md)

## P2 — Reference hero

The persistent canvas uses raw WebGL 2 to match the reference dependency. The two vertices, three fragment sources, portrait and depth map match the pinned reference bytes. The port keeps the reference's full-resolution portrait pass, .75-scale warp pass, dither pass, cover UVs, subject tuning and timing. The viewport-relative raw position comes from the shared observer, and the driver applies the original .08 and .03 lerps. Touch uses the store's last tap with idle hover strength. [Reference audit](critiques/P2/audit.md)

The original final pass writes opaque black. The compositing wrapper calls that pass for colour and uses warped coverage, raised to the brightest output component where necessary, for premultiplied alpha. The area outside the warped silhouette clears to transparent. Under the shader-only route the page colour is `#0E0D0F`. The contact sheet composites the exact same integrated output over reference black for a same-backdrop comparison. Original diffuse, glow, warp and dither colours match pixel for pixel with the default hooks at the captured reference ticks. [Default comparison](critiques/P2/contact-sheet.png) · [Pixel metrics](critiques/P2/final/metrics.json)

The reference's timed opacity and exposure remain intact. `uReveal` defaults to 1 and thresholds the existing `randFibo` noise for the next phase's loader hand-off. `uDissolve` defaults to 0 and applies the same noise to a bottom-up mask. ScrollTrigger scrubs from the hero's top crossing the viewport top to its bottom crossing the same line. Reduced motion holds a settled 2-second frame and turns off the scroll erosion and headline shift. The canvas pauses its clock in hidden tabs and holds its last draw while a transient DOM anomaly owns the motion slot. [Partial reveal](critiques/P2/final/reveal-045.png) · [Scroll exit](critiques/P2/final/scroll-exit-045.png)

Desktop registers the plane in the right 55% of the frame, anchored at the bottom. Mobile centres it and raises the headline to the portrait's upper rim. The rendering surface sits above the headline and below the eyebrow, navigation and speaker link, with a DPR cap of 2 on desktop and 1.5 on mobile. The About statement and Speakers and Tickets destinations provide the real scroll and link targets for this phase. Pending event details and lineup copy use the content store's TODO value. Next's automatic edits to the tracked project instructions are disabled. [Desktop](critiques/P2/final/home-1440.jpg) · [Mobile](critiques/P2/final/home-390.jpg) · [Phase critique](critiques/P2.md)

## P3 — Calibration and persistent dust

`Experience` owns the frame clock, context and clear. `DustDirector` renders premultiplied points after the hero on the same framebuffer. It takes fixed particle buffers and updates only transition uniforms on each frame. Targets have independent viewport transforms. The figure sampler uses the P2 depth-map silhouette and the portrait’s 1.25× cover registration, with luminance weighting and a distance-to-edge arrival order. A 60-frame timing sample selects a 40,000-point desktop or 14,000-point mobile budget, with the surplus faded out before settling at 8,000 on slower runs.

The checkout supplies a transparent PNG of the TEDxCUSAT lockup. The loader samples its alpha mask for formation and holds the source bitmap at its native aspect ratio on black. The single 100 ms slice acts on surrounding dust outside the logo’s clear space. The first-visit timeline is 4.2 seconds after asset readiness. The same beats play in 1.2 seconds on repeat visits. Reduced motion bypasses the dust director and fades from the original logo to a settled hero over 600 ms. Skip releases scroll immediately. The progress readout counts the local font faces and the logo, portrait and depth assets as they load. [TEDx organiser guide](https://www.ted.com/tedx/organizer-guide/design-and-promote-event)

The hand-off starts after the figure’s final particle arrivals. The P2 shader sources, configuration and reveal hook are used as supplied. The introductory hero clock begins at the settled reference time so its own cold-start exposure does not compete with the dust reveal. The nav and four headline bands enter over the same interval. [Phase critique and verification](critiques/P3.md)

## P4 — About, T1 and T2

The 12-column About section places the supplied statement in the left eight columns and registers the lattice to a separate area on the right. At narrow widths the text, 16 × 10 lattice, and facts sit on consecutive rows. The desktop field is 32 × 18. The one red cross uses a 9 px offset on both axes and a 1.6× point size. Its marker and semantic button share the same cell calculation. The HUD scrambles to BASELINE on section entry and retains the discovery counter after hover, tap, or keyboard activation.

T1 shares the original shader’s bottom-up `uDissolve` scroll progress. Dust delays are derived from each particle’s source height and the existing erosion threshold. A falling arc links the source positions to the field. Near the end, excess particles fade as one representative per cell settles and turns into the cross glyph. The hero headline exits left in three strips. The same canvas draws the lattice, with the observer holding nearby marks still and a noise displacement capped at 6 px elsewhere.

T2 collapses the lattice rows toward the ruler’s baseline before spreading the columns and extending the tick marks. WordScrub resolves the supplied text on entry and applies a four-step stagger on exit. The Journey landing area provides the ruler dock for P5. At reduced motion, static vector marks and a static ruler accompany fully opaque text. [Phase critique and verification](critiques/P4.md)

## P5 — Journey

Journey uses a four-viewport desktop ScrollTrigger scrub. The upper strip moves one frame width per archive year. The full-range ruler below keeps every year on screen, with three subdivisions per year and a timecode that advances in 24 steps. The ruler's dock also receives the existing lattice-to-ruler dust target. The scroll track ends with the 2026 frame registered at the strip's leading edge. On narrow screens the strip becomes a vertical document list and the playhead marks the reading line. Reduced motion uses the list, static tiles and sharp photography.

Dead years come from gaps in the edition records. The current dead frame can animate its Bayer noise at 6 fps. Crossing one on the pinned track holds the displayed position for 300 ms while native scroll continues and the director emits 20 points at the corresponding tick. The 2026 frame uses the current event title and pending date, with the Tickets link pointing to the site's Tickets section. The underlying edition record supplies its contact sheet.

The hero warp's hash, Perlin noise and eight-octave FBM field moved into `src/gl/shaders/streak.frag`. The hero reassembles the original byte sequence before compiling. Journey runs the same field at three octaves and samples five vertical offsets for bright streaks. It caps the drawing surface at 720px wide and reveals the underlying image when the velocity settles. The [hero contact sheet](critiques/P5/hero/contact-sheet.png) and [pixel comparison](critiques/P5/hero/metrics.json) show zero changed pixels at all seven sampled reference positions and times.

A native modal dialog supplies the top-layer contact sheet. The opener triggers the director burst and the dialog clips into view. Image canvases quantize each photo down to 32px cells and resolve as the image approaches viewport centre. The dialog locks page scroll, traps focus and restores it to the opener on close. The date and archive photographs still use the content store's pending values. The smear capture uses an isolated Playwright calibration image.

[Phase critique and verification evidence](critiques/P5.md)

## P6 — Speakers and T3

The archive exit and subject wipe share one viewport-relative scroll progress. Each archive frame narrows to two percent width on a stagger, with five cut bands and a downward offset. DustDirector releases points from the corresponding archive aperture into its existing scatter target. The ruler fades with the frame, and the redaction bars wipe in along straight index rules. An interaction can settle the scroll transition through the shared motion slot.

The live index renders six redacted slots when the lineup is empty. For a supplied lineup, announced and hidden rows retain their lineup order. Redactions use varied block widths and a 600 ms mono scramble before returning to the blocks. Names fit their available grid column and mobile stacks the index, name and affiliation. The viewport overlay uses a native dialog, page scroll locking, focus restoration and subject hashes. The hash also supports direct links and allows the next subject to replace the current one without adding a history entry for every step.

The preview holds a 4:5 portrait in a floating plane with .12 pointer interpolation. A WebGL 2 fragment shader uses ordered 1-bit 8×8 Bayer dithering and a 450 ms speckled horizontal threshold. Its source is shared with the hero through `speckle.frag`; reassembly preserves the original hero shader bytes. A regular image provides the opacity fallback and the reduced-motion still. Touch opens the portrait in the dialog and skips the floating preview. The six gray mock portraits are development-only, and the production test checks the compiled server and client assets for fixture content.

[Phase critique and verification](critiques/P6.md)

When the real roster is empty, development shows the six labeled mock speakers by default. The explicit `?speakers=mock` preview still works, and `?speakers=redacted` opens the development empty state for review. The production build continues to use the real roster.

## P7 · Team and T4

The last redaction bar breaks into square gaps as the contact sheet enters. The Team section uses five columns on desktop, six on wide screens and two below 768px. Names and roles remain in figure captions. The atlas crops each portrait to the same 4:5 aperture as its DOM image. Missing portraits use the member’s initials on the section’s secondary background.

One viewport-sized WebGL surface follows the visible rows. The shader samples coarse blocks on entry and slowly varies their size at rest. Inside the moving lens the sample size reaches one atlas texel. Registered sampling grids keep the outer ring from bending straight edges. Once T4 is complete, moving the lens only redraws its previous and current footprint. Touch reveals persist for the visit. Reduced motion uses the grayscale images directly.

The development query accepts team=12, team=24 or team=40. The fixture repeats the existing portrait for optical comparisons. Production takes all members from the content roster. [Screenshots and measurements](critiques/P7.md)

The development homepage shows 12 fixture members and six sample roles while the Team roster is empty. The `?team=live` override previews the public roster in development. The numbered fixture names and repeated source portrait distinguish the preview from editorial content.

## P8 · Store, Tickets and Footer

The Store uses the existing merchandise content, with an optional merch URL for the full-width link. The incoming scanline drives the section clip over 900 ms and carries a 120 ms band of grayscale grain. Alternate product images use five horizontal cuts. The fixed merch chip appears when a real URL is supplied.

Tickets extends the existing PrimaryButton with a full-width plate and 24 px erosion cells. The shared dust context gathers the existing figure samples from the corners at 1.6× the finale base scale. A separate 3,000-point pass traces the CTA rectangle during hover. Scroll position drives the figure’s upward arc into the footer lattice. Reduced motion uses the portrait and lattice statically.

The footer holds the public email, supplied social destinations, a live Asia/Kolkata clock, the licence line and a return to the top. The mobile index uses a native modal dialog with a dust backdrop. The 404 reuses the lattice with one missing cross.

Production derives titles, URLs and ticket status from content. Missing values retain TODO placeholders. The open preview is inert when a ticket URL is unavailable. [Capture review and verification](critiques/P8.md)

## P9 · Navigation and frame

The masthead is a fixed banner with a reserved row in the hero layout. The logo sits in its own stationary slot. The control rail moves in three increments on scroll direction changes, with a 12 px reversal threshold and a 32 px top zone. The frame retracts immediately when the hero title crosses the header boundary. Focus restores the header and the skip link goes directly to the hero.

A ScrollTrigger reader tracks the section at 44% of the viewport. The desktop links share one 4 px marker, and the mobile index uses the same active section. The existing Tickets control uses the shared anchor handler. Lenis leaves room for the masthead and uses the site transition curve over 1.4 seconds. Completion cues the HUD to scramble the destination label. Reduced motion uses an immediate anchor jump and static state changes.

The masthead and HUD continue to use the existing artwork and display tokens. [Navigation captures and acceptance](critiques/P9.md)

## P10 · Release polish

Touch-first entry shows the prerendered hero, title and navigation immediately. The first touch, scroll or navigation key schedules the same WebGL renderer and then crossfades the still artwork into it. Fine-pointer entry keeps the full calibration sequence, and reduced motion still uses the held shader frame. This keeps shader compilation out of a touch user’s initial reading path. The fallback uses the established portrait with a small raster grain tile and a smaller mobile source.

The shared renderer samples active dust frames in two-second windows. At more than 20 ms per frame it lowers the point count by 25%, with a short fade at the cutoff. Hidden and inactive windows do not affect the sample. The hero’s target textures remain RGBA8, the drawing buffer is capped at 3072 px per axis, and the lens can build its atlas on a detached HTML canvas when OffscreenCanvas is unavailable. The reference shader sources and their default frame math are preserved.

The simulated Store sweep holds the Tickets gather until the wipe finishes. T3 starts from the terminal archive plate. Public purchase, social and photo data continue to come only from the content file. Production prerenders the homepage and omits the laboratory routes and preview data. [QA report](QA-report.md)

## Scroll and cursor performance

Lenis, the persistent hero canvas and the section renderers share the GSAP clock. The crosshair uses raw pointer coordinates and a solid outlined mark, while shader input retains its existing momentum.
The HIGH tier preserves the hero plane and shader math. MID and LOW lower rendering resolution and dust counts, and section canvases yield to their DOM fallbacks. The GPU fence limits overlapping submissions.
The overlay and production traces report frame timing, section stalls and cursor position. The 1440 and 390 captures document the visual comparison, including the required TBA placeholders. [Before](perf/before.md) · [After](perf/after.md)

## Source-backed archive

Journey derives its historic year slots from the verified editions and appends the ANOMALY frame with TBA. Genesis uses the linked ticket vendor’s date, venue and edition text.
Verified speaker records appear in their edition’s contact sheet. Unattributed portraits and photos stay in the source-backed archive awaiting confirmation.
The Team and Store use the official roster and product images. The shared DustImage component resolves local responsive images using dither and a dust-speckle mask, with a static reduced-motion branch.
Historic contact and venue copy comes from the old footer. The ANOMALY hero uses the theme and DATE TBA, with its venue omitted pending confirmation. [Data report](DATA-REPORT.md)

## Cinematic calibration

Run the same fixed GSAP beats at both reference widths. Preload the portrait and depth textures, hold on black for late critical assets, and use a 2.8-second clock only after a completed run.
Use DustImage for the sampled lockup's resolve and dispersal. Hold the original mark around one 100 ms band shift and carry the particles into the existing hero shader's speckle reveal. Prime its rendering passes while the hero is hidden to avoid a first-draw stall during the hand-off.
On Skip, redirect the current particle positions to the figure over 0.5 seconds before revealing the shader. Release native scrolling and Lenis from the same guarded cleanup.
See the measurements and frame review in [the loader critique](critiques/loader.md).

## Calibration round two

The server emits the pre-paint guard and its own status. Critical assets and the display font finish behind it, then every full document load starts the same 6.4-second GSAP timeline at zero.
The only added hero hooks are an offscreen destination for the existing composite pass, `uArrivalMap`, and `uRevealMode`. Mode 0 selects the original global speckle reveal and remains the live default.
The loader samples the existing shader at a fixed two-second frame with neutral parallax and hover disabled. Its particles carry those RGBA-derived colours and transfer to the same frame through the blurred R8 arrival map before live motion resumes.
The guard releases with the nav and title at 6.2 seconds. Returning through the App Router bypasses the loader. The default output matched the earlier resting frame pixel for pixel. [Before](critiques/P2/golden/t2.png) · [After](critiques/loader-r2/hero-after.png) · [Loader round two](critiques/loader-r2.md)

## Calibration hydration recovery

Chrome's extension-driven hydration recovery could replace the page root and discard the loader's entry attribute.
The blocking bootstrap now records the document load independently of the DOM. The home stage restores the guard before paint while that entry is pending.
The hero and timeline retain their existing code paths. [Diagnosis and regression evidence](critiques/loader-hydration.md)

## Hero atmosphere and lettering

Variant A is the default. Its sparse depth field gives the near-black area scale at 1440 and 390, while B reads flatter and off isolates the grain and vignette. [A](critiques/hero-material/rest.webp) · [B](critiques/hero-material/background-b.webp) · [Off](critiques/hero-material/background-off.webp)
The root canvas draws the ground, dust, and native-DPR Anybody mask before the portrait composite. The approved figure programs and placement stay in use, and the DOM heading supplies the original layout and selectable text. [Before](critiques/hero-material/before.webp) · [After](critiques/hero-material/rest.webp)
Slice shift keeps its 120 ms hold. It alternates with scan and shedding slots under the shared anomaly lock, with at least six seconds between starts. The lower letter contours seed the scroll into the About lattice.
The first pass exceeded the frame budget at p95. The final pass packs coverage and edge depth into one texture read, uses 504 ambient points below High, and reuses the settled touch portrait passes. [Measurements and critique](critiques/hero-material.md)

## Attention Field

The field uses one instanced draw after the ground and before the lettering and portrait. The existing glyph and warped portrait masks protect their translucent pixels. Calm retains the existing ground treatment and 300 ambient particles, while off retains grain and vignette.
The defaults are 0.22 head clearance, 0.20 observer radius, 0.06 seam width, 0.12 opacity, and nominal 6–22 px strokes with a gap between neighboring marks. The ramp samples off-white #EDECE7 and red #E02D2D at low reflectance. `?bg=field&fieldDebug` exposes the uniforms.
The loader starts twelve boot steps at nav drop. Jitter updates at 8 fps. The 1.2 s seam moves in twelve steps and waits for the shared anomaly lock, the six-second interval, and a clear figure.
High uses the 80×45 performance fallback after the 96×54 test. Mid is 64×36 and is the mobile starting tier. Low is 40×22 with the seam disabled. T1 registers representative marks to the actual About cells, which handles the non-integer tier ratios. [Captures and measurements](critiques/hero-field.md)

## Team contact sheet and optional path

- The contact sheet occupies one viewport of page flow. It holds the full roster in source-role groups and mounts its grayscale lens only when Team approaches the viewport.
- The opt-in path owns its travel, history entry, focus trap, and disposable WebGL atlas. Its square wipe shares the PrimaryButton cell calculation. Touch briefly resolves the selected tile before opening the native snap rail.
- The cursor uses cached portrait bounds throughout both views. The wall holds its last frame under the wipe, then resumes when the overlay releases the exact saved scroll and restores focus.
- The HUD observes Team’s viewport crossing. The site’s Team navigation link directly scrolls to the wall, while inbound Team hashes can open the overlay.

## Continuous Team path

- The Team overlay now uses one native horizontal scroll position on desktop and mobile. The wheel routes vertical deltas directly into horizontal travel.
- Touch and trackpad gestures retain native scrolling. Mouse drag releases at the current position, and resizing preserves the fractional position along the path.
- The path, counter, and lens follow the rail without moving it. Explicit navigation controls can still move to a member.

## Merch route

The home sequence now carries dust from the Team path-head into Tickets and uses HUD indices 06 for RESOLVE and 07 for RESTORED.
Merch presents the sourced Genesis Tee and Hoodie with a single ambient 200-point field, an offset specimen grid and a shared footer.
The root route director retains its canvas through both route changes. Home WebGL resources are released on exit, and visible destination images decode before the dust clears.
Reduced motion uses a 200 ms browser cross-dissolve with a canvas opacity fallback. The original hero shaders and assets retain their existing settings.

## Footer redesign

The shared footer places the full-width mark above four information columns, a slim booking echo, the restored lattice and a compact utility row.
The old footer serves the official 1815 × 440 lockup as PNG. The footer SVG embeds those source bytes losslessly and DustDirector samples that same file edge-first on the root canvas.
The Genesis footer supplies the historic contact and venue details. The official Linktree supplies email, the current LinkedIn company profile supplies its destination, and the TEDx Rules supply the licence sentence.
The footer takes over the bottom frame while visible. Reduced motion and unavailable WebGL leave the intact mark visible.

## Compact footer signature

The official mark sits above the footer columns at 120–144 px, with a short gap before the first rule.
The logo assembly and pointer treatment are removed. A static mark fits the footer’s quieter role.
The ticket echo, restored lattice, utility row and dust-up return still use their existing treatments.
The home lattice reaches its settled grid within the shorter footer’s available scroll distance.

## Hidden anomalies hunt

The three displaced crosses connect Baseline, the archive ruler, and the restored footer. The third discovery cues a three-second clean portrait on the next hero visit.
The HUD subscribes to one stored bitmask. The resolve selects the existing portrait pass before the smear and grain, with no new textures or draw calls. Seven default frames matched the reference pixel for pixel. [Before](critiques/P2/golden/t2.png) · [After](critiques/story/hero-default-t2.png) · [Measurements](critiques/story.md)
Reduced motion retains discovery, brackets, highlights, and the counter while the hero remains static.

## Venue and date interlude

One viewport between Team and Tickets gives the date and venue space to resolve. January 10 means the upcoming January 10, 2027. The section waits for a confirmed current venue.
When both fields are present, WordScrub reuses the shared scroll clock and a single timeout steps the countdown. The window for LIVE is the event’s calendar day in Kochi while hours are unspecified. [Measurements](critiques/story.md)
Reduced motion shows the venue words at full opacity and keeps the one-second clock.

## Dust across routes and images

The Journey cover grows from an archive frame and contracts to that same frame. Contact sheet photos sharpen from one-bit dither as they come into view.
The cover steps through 24 thresholds with a bounded grid. The sheet uses DustImage’s small 2D buffers and the existing anomaly lock. [Image audit and measurements](critiques/story.md)
Reduced motion opens and closes the sheet directly, displays sharp photos, and uses the existing short dissolve for route changes.

## Tickets route and backend integration

The `#tickets` section on the homepage routes to `/tickets` through the lock-on bracket transition in `RouteStage` (stepped collapse to the click origin with `LOCKING` and one 100 ms slice shift, then expansion to the viewport frame with `RESOLVED`), while `SiteHeader` remains unchanged.
`/tickets` renders the live registration portal (`TicketsPortal`), 2D-canvas duotone `TicketPass`, and shared `SiteFooter` (`hideTicketEcho`, `topId="tickets-page"`), backed by a Next.js Route Handler (`/api/tickets`) that proxies `GET`/`POST` (`csrftoken`, signed `payment_quote`, UPI QR, and `multipart/form-data` proof uploads) to the deployed Django service at `https://tedxcusat-registration.onrender.com` (configurable via `TICKETS_BACKEND_URL`). On `/merch` and `/tickets`, `FooterLatticeCanvas` renders the observer-reactive 24 × 5 cross lattice and upward `dust:rise` integration on a 2D canvas without adding WebGL contexts.

## Shader line endings on Windows

Git checkouts with `core.autocrlf = true` converted `.vert` and `.frag` sources to CRLF, breaking `\n`-matched chunk injection in `HeroShader` (`warp.frag` + `streak.frag`, `dither.frag` + `speckle.frag`) and failing the `Loader` hand-off into `still` fallback.
Adding `.gitattributes` (`*.vert text eol=lf`, `*.frag text eol=lf`) and re-checking out `src/gl/shaders` preserves LF endings across platforms without altering any protected shader bytes or `scripts/shader.spec.ts` SHA-256 hashes.

## Loader readout removal

Removed the `CALIBRATING` status label and `000`–`100` progress counter from the loader (`Loader.tsx`, `app/layout.tsx`, and `app/globals.css`), leaving only the dust-to-logo-to-figure sequence and `SKIP` control.
The pre-paint `[data-boot-overlay]` element remains as an opaque `#0E0D0F` flash guard without visible text.

## Hero label cleanup

Removed the `THEME: ANOMALY` span from the hero eyebrow and the vertical `SUBJECT 00 / UNRESOLVED` frame label from `app/page.tsx` and `app/foundation.module.css`.
`DATE January 10, 2027` remains as the top-left eyebrow without a leading separator, and the frame registration crosses and ruler ticks stay intact.

## Attention Field seam removal

Removed the periodic vertical seam wipe, 1px red leading edge, and `DEVIATION DETECTED` label from `AttentionField` (`AttentionField.ts`, `attentionField.vert`, `Experience.ts`, and `foundation.module.css`).
The rest of the Attention Field (head orientation, cursor observer focus, stepped jitter, boot rings, and scroll-to-lattice transfer) remains unchanged.

## Two-part logo hold glitch

Replaced the `DustImage` Bayer dither (`2.58s–3.00s`) and single middle-band `data-slice` cut (`app/globals.css` and `Loader.tsx`) with the two-part stepped glitch adapted from the supplied `GlitchWord` reference (`envelope`, `shakeFrames`, `dropFrames`, `sliceFrames`).
Part 1 (`2.58s–3.00s`) replaces the dither with stepped shift, squash (`scale`), and flash (`opacity` dropouts) on `TEDx` (`0%–45.83%`) while `CUSAT` fades cleanly; Part 2 (`3.35s–3.70s`) applies multi-band slicing and shifting across the entire `TEDx CUSAT` lockup before returning to the unaltered PNG at `3.70s`.
On logo exit (`t >= 4.2s` or Skip), `Loader.tsx` keeps `DustImage` at `1` and fades `--mark` directly into the flying dust particles.

## Live hero shader before page reveal

Adjusted the loader finale in `Loader.tsx` and `Experience.ts` so dust flight (`4.20s–5.70s`), shader arrival (`4.55s–5.75s`), and dust fade (`5.55s–5.85s`) settle before the `6.20s` page hand-off.
Once `reveal` reaches `1`, `Experience.ts` clears `shader.arrivalMap` and advances the live `HeroShader` clock (`shader.render`) so the complete, animated figure renders on black before `ANOMALY`, nav, and the Attention Field reveal.

## Attention Field observer focus and stepped pulse

Updated `AttentionField.ts`, `attentionField.vert`, and `Experience.ts` with a `0.26` `observerRadius` and a subtle cursor focus lift (`opacity * (1 + 1.15 * wObs)`, `+0.20 * wObs` reflection, `1 + 0.50 * wObs` mark length) plus a subtle, rare 8 fps stepped radial pulse (`uPulse`, `claimTimedAnomaly`).
Both enhancements are gated by `1 - smoothstep(0, 0.25, uTransfer)` (`progress === 0` hero-only) so resting dominance remains `>= 6` (`figDiff = 0`, `wordDiff = 0`) and scroll transfer into About is completely unaffected.

## Hero figure stepped glitch and dropout

Added an erratic, Observer-Effect-gated figure glitch (`HeroShader.glitch` scissored slice hook + `figureGlitchBursts` in `Experience.ts`): three varied ~370-390 ms burst tables with irregular step holds (22-94 ms), per-band horizontal slice tears (`gl.SCISSOR_TEST`), vertical jitter, stepped `uTime`/`uDitherAmount` static grain, a ~90 ms complete dropout revealing `ANOMALY`, and a brief static re-ignition stutter before snapping back to rest.
No GLSL shaders were modified and the default `drawComposite` path (`!this.glitch || output`, including `capture()` and `captureLook()`) is unchanged; gated via `HeroMaterials.claimTimedAnomaly`, cancelled on `#hero-plane` hover, and bypassed during intro, reduced motion, and scroll.

## Single-pass dust-to-shader intro finale

Replaced the two-stage silhouette flight + bottom-up `uArrivalMap` wipe with one continuous single-pass resolve (`4.20s–5.30s`; `0.00s–4.20s`, skip, and reduced-motion untouched):
- `figureLook.ts` replaces the vertical `1 - v` arrival ramp with an organic radial-jittered distribution (`0.20 * radial + 0.80 * random()`), and `dust.vert`/`dust.frag` blend particles into `uFigureRT` colors early (`smoothstep(.20, .80, e)`) and dissolve each settled particle straight into the live shader (`vFlightDone`, `vArrival`, `uFlightReveal`).
- `Experience.ts` leaves `shader.arrivalMap = undefined` during intro (selecting `HeroShader`'s uniform `uRevealMode = 0` speckle resolve without modifying protected shader bytes) and primes the shader clock in `settleIntroClock()` so `HeroShader` animates live as dust settles (`Loader.tsx`: `figure` `4.20s–4.98s`, `reveal` `4.42s–4.97s`, `opacity` `4.78s–5.02s`, `handoffAt = 5.1`, `fullDuration = 5.3`).
- Verified against `loader-r2.spec.ts` (`preHandoffSSIM = 0.880`, `plateauMs = 0`, `alignment = {0, 0}`), `loader.spec.ts`, and `1440×900` / `390×844` captures.

### Tickets booking route

- The header, Journey, Merch and footer navigation hand off to a single Tickets route. Home retains the Past Speakers layout. The shared transition stage collapses into the click point and replaces its brackets with the route frame.
- The pass uses the checked-in hero source portrait as a static 2D duotone crop. Nearby fields decode briefly, and the existing Attention Field uses the root WebGL canvas with the pass masked out.
- Live booking status and tiers come from event content. Pending details render as TBA, and the open state hands off to the external booking URL after the validation stamp.
- The pending CTA uses a subdued fill. The critique pass enlarged the badge, softened the portrait’s highlights, clarified the barcode, and tied the lock brackets to the frame corners.

### Home lineup and past speakers

- Replace the home ticket climax, venue interlude and footer ticket bar with the Genesis speaker archive. Ticket access stays in the site navigation and booking route.
- Show ANOMALY’s announcement beside the section title. Confirmed profiles use an explicit button, a visible portrait and a native dialog.
- Publish the six verified Genesis portraits with short bios as a three-column editorial grid that becomes photo-and-copy rows on mobile.
- Keep the Journey exit and the final dust-to-lattice scroll transition. The archive portraits and home footer wordmark are static.

### HUD and merch chip removed

- Deleted the fixed HUD section readout (`01 / SUBJECT 00`, plus the scrolling section names) and the `FRAME 0000` counter site-wide, together with their ScrollTrigger, observer, scramble and frame-tick logic. The Hud keeps only the right-edge progress track. `/tickets` no longer mounts a Hud.
- Deleted the `ANOMALIES n/3` hunt counter (`HuntCounter`/`HomeHuntCounter`). The three anomaly marks, their "found" status and the hero resolve reward are unchanged.
- Deleted the `MERCH LIVE` chip and its corner brackets. Merch is still reached through the navbar `05 MERCH` link.
- Hero boxes (title, plane, explore link, date) measure identically before and after at 1440, 768 and 390 (`docs/critiques/hud-cleanup/`).

## Hidden anomalies hunt removed

The owner asked for the hunt to be removed completely. The three displaced crosses (About lattice, Journey ruler tick, footer lattice), the `ANOMALIES n/3` HUD counter, the localStorage state and the three-second hero resolve reward are deleted (`AnomalyMark.tsx`, `anomalyHunt.ts`, `Experience.updateReward`, and the footer dust's red vertex 64).
`HeroShader.resolveRadius` stays at its default `0`, so the protected shader output is unchanged. The footer and 404 lattices keep their plain "+" marks.

## About: Anomaly X field

The plus-grid panel is now a 2D-canvas "Anomaly X" field (`AnomalyXField.ts`, every value in `ANOMALY_X` in `src/lib/anomalyX.ts`). The grid is 32×18 on desktop, kept at 32 columns so it lines up with the Attention Field, 26×16 on tablet and 16×16 on mobile. The X is an analytic two-bar mask whose cells draw red "×". The field runs on `gsap.ticker` only while it is near the viewport. Its glitch uses the shared `claimAnomaly` lock with a 6–8 s gap, not the 3–5 s in the brief, because of the 6 s rule.
Scroll is scrubbed and reversible:
- The hero dust builds the X, three particles per cell along a noise-bent Bézier, turning red in the last 20%.
- The X unravels from its bottom-right arm into the "2019" Journey node, which pulses once.
- `dust.vert` gains `aEnd` and the baseline-branch uniforms. The hero shader is untouched (`shader.spec` sources unchanged).
- The desktop hold is a CSS sticky wrapper (`--about-hold: 60vh`), not a ScrollTrigger pin, so the dust targets stay analytic.
The archive photo layer exists behind `SHOW_ARCHIVE_IN_X` and is off by default. Glyphs shrink to 60% of a cell on dense tiers. Reduced motion shows a static X with 300 ms fades.
Evidence: `docs/critiques/about-x/{before,after,checks}`, `scripts/about.spec.ts` (12/12 across 1440 and 390), and 60 fps for build, idle, warm exit and reverse at 1440 with DPR 2 (`?perf`, production build).

## About X: centred, outro into the timeline bar

The X is now centred in its grid. Mask heights changed to 14 on desktop and 12 on tablet, so cols − mask and rows − mask are even and the X sits on cell edges with equal margins (before: 60% across and one row high).
Where Journey pins (≥ 48rem, motion allowed), the outro lands in the `#ruler-dock` timeline bar instead of the "2019" numerals:
- The bar only enters view as Journey pins, so the exit runs from Journey top 70% to −20%, 20vh into the 400vh pin, while the bar target holds still.
- Cells leave over the first 30% of the window, while the X is on screen, and land over the last 25%. Each arm spreads across the bar by column.
- On arrival the playhead's "2019:00" label pulses. The playhead's own transform belongs to the scrub.
- The pulse now fires from `Experience.updateBaseline`, because the About field's ticker has stopped by then.
Mobile keeps the first-year landing, because its bar sits at the end of the unpinned section. Evidence: `docs/critiques/about-x/after/*/0[6-8]-*.png`, and `about.spec` + `foundation.spec` + `shader.spec` on the production build.

## Merge: About X with Tickets and Past Speakers

- The hunt removal supersedes the HUD note above that kept the three anomaly marks: no displaced crosses remain in the footer, ruler or About.
- `DustDirector` keeps the About X build/exit modes and the footer transition (`scrollFooter`/`leaveFooter`); the old ticket finale path and its border dust stay removed.
- The About dust still hands off to the Journey bar, and the final dust-to-lattice scroll now starts from the Past Speakers section.

## Journey shows only held events

Removed the 300 ms dead-frame hold (and its dust puff), the synthesized 2020 and 2025 slots and the TBA frame. The hold froze the track while native scroll continued, then jumped it by up to 3,220 px. This supersedes the dead-frame notes in P5 and PLAN Act 3.
Cards, ticks, playhead and pin length (half a viewport per step, as before) all derive from `content.editions`. An edition without a photo or title warns at build. By the owner's decision, Journey omits a missing theme or photo instead of printing TBA.
`scroll.ts` lets key, scrollbar and focus scrolling interrupt a Lenis wheel ease. Returning to the window no longer scrolls back to the focused card, and the pinned section opts out of scroll anchoring so a Firefox reload keeps its position.
The cursor label follows the pointer instead of the bracket corner, where it landed under the fixed header. Reduced motion and mobile keep their unpinned layout.
Evidence: [before](critiques/journey-scroll/before.jpg) · [after](critiques/journey-scroll/after.jpg) · [measurements](critiques/journey-scroll/measurements.json)

## Team moves to its own page

Team left the home page for `/team`; this supersedes the home wall, the lens shader and THE PATH overlay (all removed, along with `#team` deep links). Data, copy and every tunable now live in `src/data/team.ts`; departments, counts and order are derived from it, and the role-to-department grouping is editorial.
The wave shares About's baseline sprites (`plusGrid.ts`). `GridWave` draws both the home/Team route cover (450 ms in, 450 ms out, reversed on the way back) and the scrubbed, unpinned Speakers outro, which wipes into whichever section follows. Reduced motion fades; a direct visit has no overlay.
Back and Forward now restore the scroll position saved in each history entry, on every route. The home renderer waits for the wave to clear before it starts, so its start-up cannot swallow the clear. The header stays in view on Team because the department index docks under it.
Open: no LinkedIn links or OG image exist in the repo. In installed Chrome 159 under automation the home intro stalls for 10 s or more at a time, identically on the previous commit; `/team` runs normally there.
Evidence: `docs/critiques/team-page/{before,after}`, `scripts/team.spec.ts` (7/7 at 1440, production build).

### Team header reduced

By the owner's feedback the 72svh header read as empty: its label, hint and "+" grid are gone. The heading and the count now share one line, so faces show in the first screen. "Licensee and Organizers" is "Organizers".
Do not reintroduce a decorative grid or instruction text on Team. Evidence: `docs/critiques/team-page/after/01-header.jpg`, `scripts/team.spec.ts` on the production build.

## Speakers: the anomalies, with its Journey intro and grid outro

The playhead runs past the archive to the event month, turns into a horizontal scan line and reveals Speakers. The outro breaks the portrait into the baseline grid, which fills the screen and clears diagonally over whatever section follows. It replaces `SectionWipe`, which did the clear without the portrait. All tunables and speaker entries live in `src/data/speakers.ts`.
Speakers uses the CSS sticky hold from About instead of a GSAP pin, because it overlaps Journey by one screen. One ScrollTrigger supplies the snap. Navigation links land after the intro through `registerSectionRest`. A resize keeps the current speaker.
No ANOMALY speaker is confirmed, so three unrevealed slots ship. The page drops every field of an unrevealed entry, the photo included. `NEXT_PUBLIC_SPEAKERS_PREVIEW=genesis` builds a layout preview from past speakers and must stay off the live site.
This retires the Journey frame collapse, its dust exit and the lineup status copy. The drifting band holds the shared anomaly lock at the lowest priority and freezes while another effect runs.

## Countdown: the grid counts down

A countdown sits in Team's old place, after Speakers and before Past Speakers. Its digits are red "×" cells turned inside the About "+" grid, and a tick flips only the cells that change. All tunables are in `src/data/countdown.ts`; the 09:00 and 18:00 IST event times are placeholders.
The Speakers outro no longer clears as a red wave. Its lattice eases onto the countdown's cells as the section scrolls in, then scrolls with them. `gridLanding` holds the scroll position where the two coincide, so exactly one canvas draws each mark and no cross-fade or pin is needed.
Ticks set cell states and scroll only scales them, so the two never fight. The flips are the clock itself, not an ambient anomaly, so they do not claim the shared anomaly lock.
The shared marks moved to `src/lib/grid/` (About renders byte-identical), and the unused `eventInterlude.ts` countdown is deleted.
Evidence: `docs/critiques/countdown/{before,after}`, `scripts/countdown.spec.ts`.

### Countdown: bolder digits, no hover, and a collapse into Past Speakers

By the owner's feedback the digits were too thin to read. Their "×" marks now fill most of a cell, the "+" marks around them drop to 13% opacity, and the unit labels are larger and off-white. The grid no longer reacts to the cursor; do not bring that back.
The section sticks for 70vh from 48rem up. The digits and text unwind, then the grid rows drop onto the rule that opens Past Speakers, whose heading and cards rise with the scroll. This replaces the plain fade. Phones run the same beats without the hold, and reduced motion has none of it.
The label is numbered like the other sections: "04 - UNTIL ANOMALY". Past Speakers is now a client component with eight scrubbed ScrollTriggers, so the home total goes from 6 to 14 and stays there across route trips. Evidence: `docs/critiques/countdown/outro`.

## Past speakers carousel and the ANOMALY footer

By the owner's brief, Past speakers is one native horizontal scroller with CSS snap: three cards and a 12% peek, buttons, arrow keys and mouse drag, no pin and no autoplay. Lenis keeps the vertical wheel; `data-lenis-prevent-horizontal` and the shift+wheel opt-out in `scroll.ts` leave sideways gestures native. Lenis also stops `scrollend` at the window, so the carousel listens for it there.
Only Genesis shows: the owner removed Kaleidoscope after seeing it. `shownYears` lists the editions, and the tag becomes a switcher with two or more. Tunables: `src/data/pastSpeakers.ts`.
The entrance now plays once instead of scrubbing. The countdown still lands on the section's top rule, the only scrubbed part left.
The shared footer ends the page on the hero's word. It is DOM text with the hero's grain and scanlines in CSS, because only the home page has the WebGL lettering; the crumbling edges are not reproduced. The small print uses `mix-blend-mode: difference`, so nothing covers the letters. Tunables: `src/data/footer.ts`.
This supersedes both earlier footer sections: the Kochi clock, phone numbers, venue, Facebook and X links, the lattice and its dust (`FooterRise`, `DustDirector.scrollFooter`, the `uRestore`/`uRise` branches of `dust.vert`) are gone. The hero shader is untouched and its golden frames pass.
Evidence: `docs/critiques/past-speakers-footer/{before,after}`, `scripts/past-speakers.spec.ts` (8/8 at 1440, production build).

## Speakers fits one screen, and the closing sections keep to their own

The owner reverted the "no empty viewport" pass (119f5e3) and kept one part: the scan-line intro is gone, and Journey → Speakers is a scrubbed fade (`exit` and `enter` in `src/data/speakers.ts`). Journey's extra pin for the playhead went with it. The portrait change and the drifting band are back as they were.
Speakers is titled like Past speakers, and everything follows the length of the `lineup` array: 50vh per speaker, and one name size that shrinks for the whole list if the longest name does not fit. Unannounced slots read "Speaker 01". Six placeholder slots ship.
Countdown, Past speakers and the home footer are each at least one viewport tall with their own background, clipped top and bottom (`overflow-y: clip`, because `hidden` would break the sticky holds). The full-screen grid between Speakers and Countdown (`BaselineGrid`, `gridLanding`) is deleted: the portrait breaks into a grid inside its frame, and the countdown plays its own entrance from 80% of the viewport. Past speakers no longer fades under the footer. Other pages keep their footer height.

## Speakers: one speaker at a time
Speakers is now a spotlight: a header row (title and number index on one hairline), the 4:5 portrait sized from the height left, and the speaker's profile beside it. The name list, the caption and the "View profile" panel (`SpeakerPanel`) are gone, because the profile is always on screen.
Text, "×" and red segment start with the portrait change; the portrait effect, the 50vh pin, the snap and the outro are unchanged. Incoming lines start .28s in (`profile.delay` in `src/data/speakers.ts`), so the two texts barely overlap and the portrait already shows through its grid while the text is thin.
Every profile is laid out in one shared cell, so a change never moves the page. A name that would need a third line shrinks on its own. Bios over 60 words warn in the development console.
The band across the portrait is `SPEAKER_SCAN_BAND` (grey on unannounced subjects) and the "+" is the site cursor; both stay. Tabbing to a number no longer jumps to that speaker, otherwise the active speaker's links could not be reached by keyboard.

## Footer: contact and venue
By the owner's brief the footer carries last year's kinds of information again: contact people, venue, parking, map and text social links. This supersedes the part of the ANOMALY footer entry that dropped phone numbers, venue, Facebook and X. The wordmark, licence, links, TICKETS and the entrance stay; the new blocks join the same stagger (contact, venue, map, site row).
Everything is in `src/config/footer.ts` (moved from `src/data`). Names, phones, venue and map URLs are the owner's literal placeholders, not `TBA`. Open in Maps and the map stay hidden until their URLs are set, and last year's people are not reused.
Every page now gets the full-screen footer, not only home. Row A takes the spare height, so the site row always rests on the word, which is capped at 22vh. The parking note shares its line with Open in Maps so that a 16:9 map fits 1920×1080.
On Team the header stays pinned only until the footer reaches it, then retracts as on the other pages; otherwise it would cover the footer's headings.
The map embed swallows pointer events, so the cursor brackets lock onto its frame instead of freezing at the edge.
Evidence: `docs/critiques/footer-contact/{before,after}` (`*-test-map` uses last year's embed, for testing only), `scripts/past-speakers.spec.ts` on the production build.

## Tickets route transition uses dust cover

`/tickets` renders `TicketsPortal` (UPI registration), which has no `[data-ticket-frame]` element for `TicketLockOn`. Switched `routeVariants["/tickets"]` from `"lock"` to `"dust"` in `RouteStage.tsx` so navigation no longer stalls on the 8 s lock-on safety timeout, and removed the unused `tickets:document` boot lock in `app/layout.tsx` (eliminating the 1.6 s direct-load hold). Also removed a leftover `>>>>>>> main` merge marker above.

## Ambassador route and backend proxy

Added `/ambassador` (`AmbassadorPortal`, `ambassador.module.css`) wired to the Django ambassador backend via Next.js Route Handlers (`/api/ambassador`, `/api/ambassador/oauth/login`, `/api/ambassador/oauth/callback`, `/api/ambassador/logout`) backed by `src/lib/ambassadorBackend.ts` (`AMBASSADOR_BACKEND_URL`, defaulting to `TICKETS_BACKEND_URL`). It covers all three backend states (unauthenticated track selection with OAuth warning, post-OAuth track onboarding, and dashboard with referral stats, copyable code/link, and credential card), forwarding `sessionid`, `csrftoken`, and `messages` cookies as HttpOnly cookies and falling back directly to the backend origin when `GOOGLE_OAUTH_REDIRECT_URI` points there.
Added `ambassador` (`"Ambassadors"`) to `siteFooter.links` (leaving `SiteHeader` at 6 links per `navigation.spec.ts`), registered `"/ambassador": "dust"` in `RouteStage.tsx`, and added `?ref=` prefill support in `TicketsPortal.tsx` so frontend referral links (`/tickets?ref=<code>`) pre-populate the registration form.
Verified with `npx tsc --noEmit`, `npm run build`, and Playwright (`scripts/ambassador.spec.ts`, `scripts/tickets.spec.ts`, `scripts/navigation.spec.ts` at `1440` and `390`).

## Merge: tickets into main
Main's footer, header, tokens and scroll setup are kept. The branch's only footer changes (the Ambassadors link and the `ambassador` prop) move to `src/config/footer.ts` and main's `SiteFooter`; `src/data/footer.ts` stays deleted.
On `/tickets` the footer's "Back to top" now targets `#tickets-page`, the id `TicketsPortal` uses; `#tickets` left with `TicketBooking`.
`TicketBooking` and `app/tickets/preview.lab` are no longer imported, and `RouteStage`'s lock-on variant is no longer reached; all are left in place. The branch adds no home section, dependency, Lenis instance or ScrollTrigger default.
Checked on the production build at 1440: Tickets and Merch match the branch pixel for pixel, the home page scrolls both ways without sticking, and the route suites pass. `past-speakers.spec.ts`'s Back to top test is flaky under software GL on main before the merge too.

## Tickets: event details from main
The Tickets page and its pass show the date and venue from `content.ts`, not from the registration backend, which still holds test values (25 Dec 2026, Open Air Auditorium). The venue reads TBA until `content.event.venue` is set.
The price still comes from the backend, because it is the amount the UPI quote charges and `content.ts` has none. The pass label is "Date", since no time is announced.
Evidence: `scripts/tickets.spec.ts` at 1440 and 390 on the production build.

## Tickets: heading clears the navbar
`/tickets` was the only route whose top padding left out `--masthead-height`, so the fixed header covered the status row and touched the title. It now adds it, like Merch, Team and Ambassador.
The title is pulled left by .037em to cancel the T's side bearing, so its edge lines up with the hairlines below.

## The mouse no longer changes anything but colour
By the owner's brief the custom cursor (the "+", the corner brackets, their labels and the dust trail) and every pointer reaction are removed. This overrides the Observer Effect's "clean near the cursor" rule, the cursor and erode-hover sections of HANDOVER, and `lib/observer.ts`, which is deleted. Do not bring them back.
`Corners` stays in its own file for the keyboard focus frame. Presses still send the dust burst; the press scale is gone.
The ported hero shader is untouched: `Experience` now always feeds it the resting pointer (.5, .5, no hover), and the golden frames match with the mouse moving. The additive shaders (lettering, shedding, attention field, dust) lose their pointer terms, which equals their old no-pointer output. Idle glitches no longer pause when the mouse is near.
Team names and roles always sit under the tile in mono; Team and Past speakers photos stay grey. Merch no longer swaps to the second photo on hover; it is still in the product detail. "RESOLVE" is gone from all copy.
Evidence: `scripts/pointer.spec.ts`, `scripts/shader.spec.ts`, `docs/critiques/no-cursor/{before,after}`.

## Hover glitches come back on the controls
By the owner's request three hover effects return after the cursor cleanup: the cell dissolve on `PrimaryButton`, the letter scramble on `NavLink`, and the underline on `TextLink` (Explore speakers) that slices and joins into one line.
They settle in place: no magnetic pull, press scale, arrow shift or cursor. They go through the shared anomaly lock, and reduced motion gets a plain colour change instead.
Everything else in the entry above still holds. Evidence: `scripts/global.spec.ts`, `scripts/pointer.spec.ts`.

## Calmer hero glitches
By the owner's request the hero glitches less. The figure burst loses its full dropout and the stutter after it (about 380 ms down to about 130 ms), and tears at 35% of the old distance (`glitchStrength`).
It now comes every 24-34 s instead of 9-13.5 s. Lettering effects come every 14-20 s instead of 6-9 s, and any two hero effects are at least 11 s apart instead of 6 s (`heroGap`).
The ported hero shader and its resting output are unchanged; `scripts/shader.spec.ts` golden frames still match.
Evidence: `docs/critiques/calm-hero/`, the first frames of a burst before and after.

## Photo hover returns on Past speakers and Team
By the owner's request, hovering or focusing a Past speakers card or a Team tile resolves its photo to colour and shows the red "×". On Team the other photos in the group dim to .7, as before.
Team names and roles stay under every tile; the old overlay caption does not return. Nothing moves or scales.
Evidence: `scripts/team.spec.ts`, `scripts/pointer.spec.ts`, `docs/critiques/photo-hover/`.

## About: the bottom strip becomes a rolling banner
By the owner's brief the static facts strip under About is now one slow line moving right to left, in the same frame, type and colour, with a red "×" at cap height between items. Text and speed (40 px/s at every width) are in `src/config/about.ts`; `siteCopy.aboutFacts` is gone.
It is a CSS transform animation, so it adds no frame loop. The script only measures one set's width (on font load and resize) and pauses it while About is off screen. Nothing reacts to the mouse or the scroll.
It keeps `data-about-reveal`, so it enters with the strip's old timing. Reduced motion shows one still, centred line. On phones the strip is now one line instead of wrapping, so About is 76px shorter at 390.
By the owner's request the text is then raised from the strip's 14px to 18px; the "×" and the gaps scale with it, and the speed stays 40 px/s.
Evidence: `scripts/about-banner.spec.ts`, `docs/critiques/about-banner/{before,after}`.

## About: no hold, less space under the banner
By the owner's request About no longer sticks on desktop: the 60vh CSS hold (`holdVh`, `--about-hold`) read as the scroll getting stuck. This supersedes the hold noted in the Anomaly X entry; Speakers and the countdown keep theirs.
The X still completes while About's top goes from 60% to 20% of the window, and still leaves from Journey top 70%. Between the two it now rests for half a screen of scroll instead of 110vh. The dust targets already handled a section without a hold.
The space under the banner is 32px instead of 81px at 1440 (`--space-8`, also on phones).
Evidence: at 1440, 12 of 52 steps of 45px through About used to leave it still; now none do. `docs/critiques/about-banner/after` is refreshed.

## Loader outro: the dust builds the figure, then the figure appears
By the owner's brief the logo-to-figure flight is slower and has one order: dust leaves the logo and builds the head first and the shoulders last (1.8 s per particle, .6 s stagger), holds .15 s, then cross-fades to the real figure in .6 s. The loader now runs 7.6 s instead of 5.3 s. This supersedes HANDOVER's "one natural motion" overlap and its arrival map.
The old outro held 60 fps; it looked jerky because 40,000 unpaired particles crossed at random in .78 s while the figure was already showing through. Logo and figure points are now paired row by row, left to right, before the clock starts (`pairPoints`), and the path is a pure function of elapsed time. Timing: `src/gl/formation.ts` and the top of `Loader.tsx`.
The Skip button is gone, by the owner's decision; this supersedes HANDOVER's "loader skippable". Reduced motion holds the logo .8 s and cross-fades in .4 s.
The only hero shader change is an additive `uFade` (default 1) for the cross-fade; the golden frames differ by 0 pixels.
Evidence: `docs/critiques/loader-formation/`, `scripts/loader.spec.ts`, `scripts/shader.spec.ts`.

## Hero exit: ANOMALY leaves before the figure does
The doubled word was one lettering layer cut into three bands that slid left at different speeds, plus dust that started on the letters' edges and drew a second outline. Both are gone: the word dissolves in place with its own grain and is gone by 37% of the hero's scroll-out, with the date and Explore speakers.
The figure starts to erode at 32% (`heroExit` in `src/lib/anomalyX.ts`), so the word never shows through a half-erased body. The dust for the About X leaves from the shoulders; the cells still fill from right to left in the same window.

### Loader outro: haze instead of rows, and no pause
The owner disliked the row-by-row flight and saw a pause before the shader. The logo now crumbles in soft patches, spreads into a drifting haze and condenses onto the figure, head first. Pairs are loosened (`loosen` in `pairPoints`) so the dust mingles instead of moving as a sheet.
The .15 s hold is gone, so the real figure no longer waits for the last grain. It fades in from the head down behind the landing dust (`uSweep`, additive in `composite.frag`), while the shoulders are still settling. The header and ANOMALY arrive on the last .1 s of that fade. The loader runs 7.35 s.
Golden frames still differ by 0 pixels. Timing: `src/gl/formation.ts`.

### Loader outro: one stream to the right, formed from the top down
By the owner's request the haze no longer spreads both ways. The dust leaves the logo heading right and arrives still heading right (`c1` and `c2` in `dust.vert`), then settles into the figure.
It forms clearly from the crown to the shoulders: landing takes 1.2 s from top to bottom instead of .6 s, dust for the head leaves first, and the real figure fades in behind it in the same order. The loader runs 7.45 s.

### Loader outro: back to one short, straight move
The owner wanted the original single motion, not a curved flight: the stream read as an S shape before going right. The curve, drift and haze are gone. Every grain now flies straight from its place in the logo to its place in the figure (`dust.vert`), as in the 12 December version.
The move takes 1.3 s. The head lands at .85 s and the shoulders .45 s later, and the real figure fades in behind them in the same order. Paired points and the pause-free fade stay. The loader runs 5.75 s, down from 7.45 s. Timing: `src/gl/formation.ts`.

### Loader outro: a line builds the figure from the crown down
The owner wanted the entrance to mirror the hero's exit into About, not the whole figure at once. A line now sweeps down the plane at a steady speed in 1.15 s. Grains wait in the logo until the line reaches their place, then fly straight there in .5 s. The real figure fades in row by row as they land, so nothing shows below the line.
The line starts at the crown (`crown`, measured as 3.6% of the plane at 1440 and 390). The loader runs 6.16 s. Timing: `src/gl/formation.ts`.
`loader-r2.spec.ts` now compares the hair, neck and shoulders with the still reference, with the same limits. The face's streaks run live for longer before the hand-off, so they no longer match a still.
The logo empties from top to bottom too. It first seemed to vanish from right to left, because dust from its left end flies furthest and cleared last. That end now leaves up to .22 s earlier (`lead`) and lands with the rest of its row, and the pairing is tighter (`loosen` .12), so the wipe has a clear edge. The loader runs 6.28 s.

### Loader outro: the logo leaves from right to left
By the owner's decision the logo empties from right to left, the end nearest the figure first. This replaces the top-to-bottom wipe above. `pairPoints` now gives the logo's right end to the crown and its left end to the shoulders, so the figure still builds from the head down.
The wipe (`wipe`, .95 s) and the build (`sweep`, 1.1 s) each move at a steady speed, so the bold TEDx does not hold the wipe up. `lead` is gone. The loader runs 6.11 s.

## Merch photo hover returns
By the owner's request, hovering a Merch product dissolves to its second photo again, as it did before the cursor cleanup. This supersedes "Merch no longer swaps to the second photo on hover" in that entry.
The code is the original: `DustImage` with `transition="interaction"` (420 ms, through the shared anomaly lock). Touch never triggers it, and reduced motion swaps the photo without the dissolve. The old `VIEW` cursor label stays out because the custom cursor is gone.
Fixed with it: moving straight from one product to the other made the first one jump instead of dissolve, because two effects of equal priority cancel each other in the anomaly lock. Photo dissolves now join one `group` in `claimAnomaly`, so one photo can leave while the next arrives. A route change still settles both, and effects without a group behave as before.
Evidence: `scripts/merch.spec.ts`, `scripts/pointer.spec.ts`, `docs/critiques/merch-hover/{before,after}`.

## Team uses the same page transition as Merch and Tickets
By the owner's request, every trip to or from `/team` now plays the dust cover that Merch and Tickets share (600 ms in, 700 ms out, 150 ms each on Back and Forward). It is one entry in `routeVariants` in `RouteStage.tsx`, not a copy. This supersedes the `GridWave` route cover in "Team moves to its own page".
The diagonal "+" overlay is gone: `src/lib/grid/wave.ts`, its canvas and CSS, `data-route-wave`, `data-route-clearing` and `route:clearing`. The grid used by the Speakers outro and the countdown (`glyphs.ts`) is untouched.
Team's header entrance is unchanged but now starts on `route:revealed`, after the dust, as the Merch title does. Photos on the first screen do not wait: they are in place under the dust (`data-seen="covered"`), because holding them back left empty tiles for over a second. Groups further down, and direct visits, keep the tile reveal. The home renderer no longer waits when coming from Team, the same as from Merch.
Evidence: `scripts/team.spec.ts` logs each leg's phases and lengths against Merch to Tickets; `docs/critiques/team-transition/{before,after}`.

## Hero contrast: deeper blacks, truer reds, cleaner greys
By the owner's request. Every value is in `src/config/heroColor.ts`; nothing moves and no copy changes.
The figure is graded in an added step of `composite.frag` (`uGrade`, off by default), so the golden frames still differ by 0 pixels. Levels and the S curve act on brightness only and saturation never brightens, because per-channel crushing turned the reds neon and clipped the face. The red is the site's `--red`. The loader samples this same render, so its dust matches; the dust into About already uses `--red`.
The vignette belongs to the hero now, not the viewport: 40% at the edges, fading to exactly `--bg` where About starts. The glow is 15% smaller; its strength is 2, which makes the red that shows beside the head about 25% stronger than before (1.25 left it dimmer, as most of the glow is behind the head).
ANOMALY's stripes are a neutral `#5a5a5e`. The Attention Field goes from .13 to .09, so it keeps its distance from the darker figure (`hero-field.spec.ts`). The static fallback has its own graded export (`scripts/hero-fallback.mjs`); the originals stay for the other pages.
Evidence: `docs/critiques/hero-contrast/{before,after}`.

## Hero frame back to its faint lines, polish tests brought up to date
The owner rejected the solid grey frame: at full strength the ruler ticks read as new lines and the border as too heavy. The border is `--hair` again, the ticks 8% and the corner crosses 35% of `--ink`, exactly as before the contrast work. `greyValue` now only colours ANOMALY's stripes.
Two `polish.spec.ts` checks described parts that are gone: the loader's CALIBRATING label (removed on purpose in 7e0ddab) and the old booking component. They now check the loader's named logo, and that the address cannot open registration on the current Tickets page.
Evidence: `docs/critiques/hero-contrast/after`.

## Home sections settle full screen when the scroll stops
By the owner's brief, stopping within 18% of the window height of a rest position glides there in .7 s (`easeOutCubic`). Rest positions are the top of Hero, About, Countdown, Past speakers and the footer, and the pin start and end of Journey and Speakers; they are read again on every ScrollTrigger refresh. Speakers' pin end is its trigger's end, where the last portrait is still whole, not the later point where the section lets go. Values and flags: `src/config/scrollSettle.ts`; logic: `src/lib/scrollSettle.ts`, run from the one master loop.
Only the visitor's own wheel, key or touch scrolling can lead to a settle. Links, Back to top, route changes, restored positions, snaps inside a pin, the carousel and scrollbar drags never do, and any input cancels it from the current position. Off inside pins, off `/`, under reduced motion, while scrolling is locked (loader, menu, dialogs) and on touch.
One rule goes beyond the brief: a section being left does not pull the visitor back while they move away from it. Otherwise one wheel notch and a pause (100 px, inside the reach) would return them to the same section every time.
The dwell trims the wheel delta in Lenis's `virtualScroll` hook by up to 30% within 6vh, for at most 400 ms, and not at all above one window height per second. A slow pass loses about 16 px of 300.
Evidence: `scripts/scroll-settle.spec.ts`. No capture pairs: nothing changes while the page is at rest.

## Countdown leaves row by row, so no screen is empty on the way to Past speakers
By the owner's brief. Each grid row and each text now leaves by its own place in the viewport: it rests until its lower edge enters the top 20% (`outro.band` in `src/data/countdown.ts`) and is gone as that edge leaves the screen. One progress value for the whole section used to clear it while it still filled the window; the tallest empty band falls from 70% of the window to 21%, which is the resting layout's own spacing.
The unwind, the drop, the fade and their easings are the same. The rows now drop onto the band's lower edge instead of the section's end, because falling further would cross rows still at rest, and the top row goes first, because it reaches the band first.
The 70vh hold is gone: it existed to play the outro, and with nothing left to play it would read as the scroll sticking. Countdown is one viewport tall. This supersedes the hold in "Countdown: bolder digits, no hover, and a collapse into Past Speakers".
Past speakers starts its title as the section's top passes 95% of the viewport, and its cards as the row does (`entrance` in `src/data/pastSpeakers.ts`).
Evidence: `scripts/countdown-outro.spec.ts`, `docs/critiques/countdown-gap/{before,after}`.

## Tickets: types as cards, one page per type
By the owner's brief, `/tickets` lists the ticket types as cards and `/tickets/<slug>` holds the registration form for one. The types live in `src/config/tickets.ts` and are read only through `getTicketTypes()`, so an API can replace the config. Early Bird, Student and General are placeholders at ₹1 and say so on screen.
A status set by hand wins; "open" follows the sale window. Types that are not on sale and unknown slugs redirect to the cards. `?ref=` from ambassadors' links is kept through the cards, Change and redirects.
The amount shown now comes from the type, which supersedes "The price still comes from the backend" in "Tickets: event details from main". The backend still signs its own single price into the quote, so the two must stay equal. The QR is drawn in the page (`uqr`, no dependencies), because the backend's always carries its own price.
The submission is unchanged, and no field of it can carry the type. Student ID and extra attendees are built behind `ENABLE_EXTENDED_FIELDS = false`. What the backend needs: `docs/tickets-backend-handoff.md`.
Evidence: `scripts/tickets.spec.ts`, `docs/critiques/ticket-types/{before,after,states}` (`states` uses a test config, not the shipped one).

## Tickets: cards and checkout follow the full brief
The owner supplied the design sections missing from the first pass. Cards sit 3, 2 and 1 to a row with the 12px brackets from Speakers, a large price in the display font and the status as a mono line. Sold out cards are at 40%; coming soon reads "Opens Jan 1" with SOON on the button. Closed types leave the grid unless `SHOW_CLOSED_TICKETS` is on.
A slug that is not on sale sends the visitor back with a one-line reason, read once and taken out of the address. The summary is one bar: name, price, CHANGE. The pass keeps its original rows and gains TYPE, with "ADMITS N" for more than one. Whole rupees show without decimals.
Nothing reacts to the pointer except the button, which keeps the shared TICKETS hover. The student ID accepts a PDF. The backend stays untouched, so its parts of the brief are in `docs/tickets-backend-handoff.md`.
Evidence: `scripts/tickets.spec.ts`, `docs/critiques/ticket-types/{after,states}`.

## Tickets: placeholders held at coming soon
By the owner's decision, Early Bird, Student and General are set to `coming_soon` by hand in `src/config/tickets.ts` until their names and prices are real. Their pages redirect to the cards, so the form cannot be reached on the site.
The tests that need a type on sale skip while there is none.

## Footer: sized to its content
By the owner's brief, Contact and Venue no longer take the spare height; the word's row does. The map block is always there: a static "+" grid with "MAP AVAILABLE SOON" until `mapEmbedUrl` is set. This supersedes "Row A takes the spare height" and the hidden map in "Footer: contact and venue".
Contacts sit side by side (three to a row from three people on). The 16:9 map is taller than the contact text, so the left column spreads its heading, people and email over that height, and the email ends level with the map.
Steps: 8px from name to role, 16px either side of the hairline, 3vh + 3vh around the rule between the details and the site row, 4vh below the site row plus the rest above the word. The footer is exactly one screen at 1440×900 and 1920×1080.
The site row is one line from 1280px, with tighter gaps below 1400px. At 1024–1279px the links drop to a second line, because the row needs about 1,180px.
Evidence: `docs/critiques/footer-layout/{before,after}` (`*-test-map` uses last year's embed, for testing only), `scripts/past-speakers.spec.ts`.

## Final polish: one spacing scale, a firmer settle, and a stop at Past speakers
By the owner's brief, every section reads `--section-pad-top` (3rem, 2.75rem on phones), `--section-pad-bottom` (2rem), `--heading-gap` (2rem) and `--hairline-gap` (1rem) from `globals.css`; so do the `/team`, `/merch` and `/tickets` headers. Past speakers stays centred in its screen. Speakers and Countdown no longer leave room for the header, as About, Journey and Past speakers never did: it covers their heading while one scrolls up.
Settle: reach .24, .6 s; dwell 8vh, up to 40%. A wheel scroll heading past Past speakers at under two window heights per second now glides to rest there (`stops` in `src/config/scrollSettle.ts`). This is the one case where the rest of the same gesture does not cancel a settle. A pause after it has stopped, a harder push, any other input or 1.2 s hands the wheel back.
Journey: the space under the ruler goes to the cards. The flag counted 24 steps between two cards as if they were months; `src/lib/timecode.ts` now counts real months across years. Only Genesis has a confirmed date, so at the other cards the flag shows the year alone.
Speakers loses the "×" over the active number. Footer: columns stack from the top and sit in the middle of the spare height, the map (16:10) moves beside the venue text so both columns are about as tall, and Ambassadors leaves the links. This supersedes the column spread in "Footer: sized to its content".
Merch cards get the ticket cards' BUY button, linked to the store address their detail view already uses. The favicon set is traced from the logo file by `scripts/favicon.py`.
Evidence: `docs/critiques/final-polish/{before,after}` (`scripts/polish-capture.mjs`), `scripts/{scroll-settle,journey,merch,foundation}.spec.ts`.

### Merch: products and BUY on one screen
By the owner's request the photos give way to the buttons: their height is capped at what the window leaves after the header, title, text and button, so both products end 32px above the fold from 720px tall up. Below that the photo keeps 11rem and the page scrolls. Evidence: `scripts/merch.spec.ts`, `docs/critiques/final-polish/after/*-merch.jpg`.

## Hero lines: brighter, and they follow the mouse again
By the owner's request the Attention Field's lines are 30% more opaque (`fieldOpacity` .09 to .117) and 25% lighter (`fieldLight` 1.25), both in `src/config/heroColor.ts`. The figure now outshines the brightest line about 5 to 1 instead of 6 to 1, so the limit in `hero-field.spec.ts` moved with it.
The lines turn toward the mouse, lengthen and brighten around it, with the shader terms from before "Remove the custom cursor and all pointer reactions" (`2a12aec`). This is the one exception to that entry. `src/gl/FieldPointer.ts` serves the field only: mouse only, off with reduced motion, and read only while the hero is drawn.
The figure's shader, position and size are unchanged: the owner chose to keep them as they are.
Evidence: `docs/critiques/hero-lines/{before,after}`, `scripts/hero-field.spec.ts`.

## Performance audit: same picture, less work
By the owner's brief, with no visual change. The stage keeps the hero's linked programs, textures and figure between visits to home, shaders link in parallel ahead of use, and heavy preparation runs in slices (`src/lib/slices.ts`, `src/gl/programs.ts`). Every canvas runs on the shared ticker.
`HeroShader.ts` changed additively only: it can take a program that is already linked, and `captureLook` is split into `drawLook` and `readLook`. Sources and assets are unchanged, and the golden frames in `scripts/shader.spec.ts` pass.
The quality net acts only under 45 fps for 3 s, in five small steps, and undoes steps that bring nothing. This supersedes the automatic HIGH / MID / LOW drops; `?quality=` still forces those.
The unreachable ticket lock-on transition is gone. Routes load when a visitor reaches for their link, not while home is idle.
Evidence: `docs/performance-report.md`, `scripts/perf-audit.mjs`, `scripts/perf-visual.mjs`, `scripts/{shader,merch}.spec.ts`.

## About: the clearing
By the owner's pick (option 3, "Clearing", of the About study), the "+" grid fills the whole About frame: 42 columns on desktop, 32 on tablet, 16 on phones, with rows following the height. The X sits two cells from the right edge. A block of cells on the left half drops out for the statement, now set in the body face (Host Grotesk 400, TEDxCUSAT at 650) as in the study, instead of the display face. On phones the statement clears the top rows and the X sits below. The values are in `clearing`, `marks` and `turn` in `src/lib/anomalyX.ts`. This replaces the centred 32 × 18 panel in "About: Anomaly X field" and "About X: centred". The Attention Field still lands on the real cells, because it registers to the measured grid.
Hero → About: the hero dust still builds the X, but each X cell starts as a "+" and turns 45° into a red "×" as its dust lands. Once the headline window passes 60%, the cleared cells drop out one by one. The lines then rise 10px into place, on their own clock (CSS keyed to `data-cleared`), so they always finish. Scrolling back to the hero closes the clearing.
About → Journey: the lines leave top first, scrubbed. The X's dust still flies to the timeline bar (the first year on phones), and each cell turns back into a "+" as its dust leaves. Then the grid fades out from the bottom right. The resting "×" now has its own whole-pixel vector sprite. `about.spec` counts red-dominant pixels, so the X's .85–1 breathing no longer moves its count. The frame draws 882 marks at 1440 instead of 576; this was not measured on a real GPU (`?perf`).
Evidence: `docs/critiques/about-clearing/{before,after}/{1440,390}` (`scripts/about-x.spec.ts`), `scripts/about.spec.ts` (8/8 repeated runs of the dust test).

## About → Journey: a scan line instead of dust
The owner found the dust outro disconnected and saw the timeline bar drawn before the dust reached it. Now a 1px red scan line crosses the screen left to right while Journey's top rises from 95% to 5% of the window. About stays to the right of the line and Journey shows to its left (both clip-pathed), so the archive is uncovered exactly where the line has passed. "+" marks within three cells of the line brighten, and X cells turn back to "+" four cells before it reaches them. The whole hand-off is one ScrollTrigger reading the cached geometry, so it reverses exactly. This supersedes the outro in "About: the clearing" and "About X: centred, outro into the timeline bar".
The dust exit is gone: `journeyNode`, the exit timing and the `uExit`/`uExitMode` branch in `dust.vert`. The hero → X build is unchanged. The statement's line-by-line exit is gone too, because the clip takes the text.
Journey's timeline bar forms only once it is 90% in view (`data-formed`, an IntersectionObserver): its hairlines draw left to right, each tick and year steps in as the line passes, the playhead drops in four steps, and the flag pulses at 1.25 s. It unforms only when it falls back below the window. It forms where Journey pins on desktop, and at the end of the list on phones.
Evidence: `docs/critiques/about-outro/{before,after}/{1440,390}` (`scripts/about-x.spec.ts`; `10-bar-forming` and `11-bar-formed`), `scripts/about.spec.ts`, full suite 116/116 at 1440 and 390 on the production build.

## The route cover can no longer stay black
The owner saw a blank black screen now and then when opening and leaving Team. It was the shared dust cover in `RouteStage.tsx`, so every page had it. The look and the timings (600 ms in, 700 ms out, 150 ms each on Back and Forward) are unchanged.
Photos: the cover waited without limit for every visible photo, so one slow file kept the screen black (a 12 s photo gave 14 s of black). It now waits 1.2 s at most (`photoWaitMs`); a late photo fades in on the open page.
Back and Forward: pressing them again while the cover closed left it waiting 8 s for a page that would never arrive. The trip now goes to wherever the browser is when the cover has closed, and opens at once if that is the page already here. A press in the instant the pages swap no longer loses its history entry.
Reduced motion: every page change froze for 4 s, because it waited for frames that a view transition does not draw. That path uses a timer.
Evidence: `scripts/route-cover.spec.ts` (fails on the previous build, 40/40 repeated at 1440 and 390), full suite 124/124 on the production build.

## Ambassadors: two portals, each with its own leaderboard
The owner asked for Campus and First Year to be separate. `/campus-ambassador` and `/first-year-ambassador` render the same `AmbassadorPortal` with a `track`, so they cannot drift apart; the names, paths and copy are in `src/lib/ambassadorTracks.ts`. `/ambassador` only links to the two, so older links still work. This supersedes the shared track selection in "Ambassador route and backend proxy".
Sign-in returns to the portal it started from (`tedx_amb_track`, one hour). "Already registered" passes `from`, not `type`, so it never creates an account in the wrong track. An account opened in the other track's portal gets a link to its own, and no dashboard.
The leaderboard counts verified referrals only: top 10 active ambassadors of that track, ties share a rank, and your own place shows below if it is lower. Only signed-in ambassadors see it, with names and counts only. The backend sends it as JSON inside the dashboard page (`TedxPayment`, branch `feature/ambassador-leaderboard`); until that is deployed the panel says it is unavailable. It has no animation.
Evidence: `docs/critiques/ambassador-split/{before,after}/{1440,390}`, `scripts/ambassador.spec.ts`. Full suite at 1440 and 390 on the production build: one loader timing test failed while both suites ran together and passed 2/2 on its own.

## Coupons: a public leaderboard of its own
The owner wanted a leaderboard for coupon sales, separate from both ambassador ones. `/coupons` shows only that: rank, name, books and coupons sold. No sign-in, no prize copy (nothing was supplied), no animation of its own.
Staff type the totals in the backend's new "Coupon sales" page (`TedxPayment`, branch `feature/ambassador-leaderboard`), and `/api/coupons` passes on those four fields only. It ranks by coupons sold, then by books; equal on both share a rank, and nobody appears before their first sale. A book is about 50 coupons, so the two numbers are entered separately and neither is worked out from the other.
It reuses `ambassador.module.css`, so the three leaderboards match. Nothing in the menu or footer links to it yet.
Evidence: `docs/critiques/coupons/after/{1440,390}`, `scripts/coupons.spec.ts`. New page, so there is no "before".
Full suite at 1440 and 390 on the production build: the About banner loop test failed once while other work was running, and passed 2/2 on its own.

## Ambassadors and coupons: security fixes
A review of the new pages found that anyone with a Google account could sign up and read ambassadors' names. Sign-ups now wait for an organizer's approval. Until then the portal shows "Awaiting approval", with no referral code and no leaderboard; inactive accounts get the same. Deploy the backend (`TedxPayment`, branch `feature/portals-secured`, which replaces `feature/ambassador-leaderboard`) before the site.
The ambassador API refuses posts from other sites, and its redirects are paths only, so a forged host cannot change them. `/api/coupons` asks the backend at most once every 30 s, so a new total can take that long to show.
Every page now sends `frame-ancestors 'none'`, `base-uri`, `object-src`, `form-action`, `nosniff` and a referrer policy. Scripts are not restricted, because the pages use inline ones. No visual change.
Evidence: `scripts/ambassador.spec.ts`, `docs/critiques/ambassador-split/after/{1440,390}/*-awaiting.jpg`.
Full suite at 1440 and 390 on the production build: 134 passed, none failed.

## Waiting for the sleeping backend
Render's free plan puts the backend to sleep, and waking it takes about half a minute. During that time it can answer with an error at once, and the ambassador page then said it could not reach the server. `readBackend` in `src/lib/ticketsBackend.ts` now asks again every 4 s for up to 55 s. The ticket, ambassador and coupon pages use it for reading only; a submitted form is never sent twice.
The ambassador page also recognizes the backend's new wording for "Google sign-in is off". No visual change.
Evidence: `scripts/ambassador.spec.ts`. Full suite at 1440 and 390: 133 passed; two timing tests (`journey`, `loader-r2`) failed while the Mac was busy, and each passed twice on its own.

## Event details and ticket types come from the dashboard
The owner changed the price in the dashboard and the ticket page did not follow: prices, ticket types, date and venue were written in the code. Staff now set them all in the backend (`TedxPayment`, branch `feature/ticket-types`; deploy it first), and `useSite()` gives them to the hero, countdown, tickets, team page and footer. This supersedes "event details come from content.ts".
Pages render from the last known answer (`getSite`, refreshed after a minute), so the sleeping backend never holds one up. Each visit then asks `/api/site` once for anything newer. The date in `content.ts` is used only if a build cannot reach the backend. Without a date the countdown section is left out.
The form asks for the price the backend signed for that ticket, so what is paid and what is recorded cannot differ. Closed types now show dimmed; staff hide one with the "Hidden" status. The footer shows times, and its placeholder names, phones and "Free parking available" are gone until staff enter real ones.
Tests read `scripts/fixture-backend.mjs`, never the live event. No new motion or effects.
Evidence: `docs/critiques/live-event-details/{before,after}/{1440,390}-{tickets,footer}.jpg` (the "after" shows test data), `scripts/tickets.spec.ts`.
Full suite at 1440 and 390 on the production build: 142 passed; the footer's Back to top test failed once while both halves ran together, and passed 5/5 on its own.

### Hero to About dust
Only evaluate the flight path in use. Clip invisible grains before calculating the curve.
[x] Forward and reverse X formation passed at 1440 and 390. See test-results/transition-audit.log and test-results/mobile-audit.log.

### Portrait edge
Fade the side and bottom edges in the live composite. The reference and offscreen passes leave uEdgeBlend disabled.
[x] Compared test-results/before1440.png and after1440.png, plus before390.png and after390.png. The shoulder cutoff blends into the texture.

### Motion and route audit
Keep a render deadline across refresh ticks, resetting after stalls. A 60 Hz simulation improved the 24 fps schedule from 20 to 24. Real GPU timing remains unverified.
[x] Production build passed. Eight routes at two widths passed the initial walkthrough in test-results/smoke-local.log.
[x] After pacing changes, four desktop checks and three mobile checks passed in test-results/transition-audit.log and test-results/mobile-audit.log.

## Polish: a plain navbar, a smooth return, one speaker per gesture
By the owner's brief, the nav labels lose their numbers, on desktop and in the menu.
Navbar return: a trace showed the page holding 60 fps. The stutter was the bar itself: its ground and logo appeared in one frame and the links followed in three 70 ms steps. The three now slide together in 280 ms, by transform only. This is an exception to stepped motion, for the header alone.
Speakers: `wheelSteps.ts` lets one wheel or trackpad gesture reach the next speaker and no further, momentum included; the snap still decides where the page rests. A wheel that keeps turning goes on after 0.7 s. Beyond the first and last speaker nothing is held back. A gesture from outside stops at the first speaker it meets, unless it is a fling from more than the section's length away. Page Down and Space also move one speaker. Values are in `wheel` in `src/data/speakers.ts`.
Links: a fresh load of `/#speakers` or anything below it, and some reloads, landed about 2,300 px short, because the browser scrolled before Journey's pin added its length. A nav link pressed while a speaker was snapping went nowhere. Both land now. A " · " no longer hangs at the end of a wrapped line (`.separated`).
Evidence: `scripts/speakers-scroll.spec.ts`, `scripts/navigation.spec.ts`.

### Hero lines after the softer portrait edge
Feathering the portrait's edges (see "Portrait edge") dimmed the figure a little, so it no longer outshone the brightest line 5 to 1 (4.93). By the owner's decision the lines give way instead of the figure: `fieldOpacity` goes from .117 to .105, the largest value that passes. Colours round to 8 bits, so the brightest line on screen dims by only about 2%. The shader and the limit in `hero-field.spec.ts` are unchanged.

## Polish: full-screen landings, a filled footer, no empty end to Journey
By the owner's decision, section links land with the section's top on the screen's top. The header leaves on arrival, so it covers nothing (`anchor:arrive` in `SiteHeader.tsx`).
Journey: each year moves the strip by an equal share of what does not fit, so 2026 stops against the right edge with 2024 beside it. Before, it stopped at the left with 39% of the window empty. Its photo is still to come.
Footer: the columns stretch over the spare height instead of floating in it. The map fills its column, the organizers are ruled rows with larger names. On pages with their own ground the footer has no background of its own.
Numbers are gone from the section labels, Tickets, Merch and the error panels. A merch card says Buy once, on its button.
Evidence: `scripts/journey.spec.ts`, `scripts/speakers-scroll.spec.ts`; compared at 1440x900, 1920x1080, 1280x720 and 390x844.

### Ticket form errors
The site looked for the backend's error lists by an exact tag, but Django 5.2 also puts an id on them, so every field error was dropped and only "Review the highlighted fields" showed. The ticket and ambassador parsers now accept extra attributes.
[x] Checked against the real backend form: unknown or inactive referral code, bad phone, bad and repeated UTR each name their field, and an active code submits. Captures in docs/critiques/ticket-field-errors/after/.

### Venue and organizers
They do not change, so they moved from the dashboard to src/config/event.ts, with the values staff had entered. The site ignores any the backend still sends. Date, contact email and tickets still come from the dashboard.
[x] Footer, hero and tickets show them at 1440 and 390, and the ticket, ambassador, countdown, foundation, global and team tests ran on the production build: 56 passed, 2 failed. Team Back then passed 5/5; the sleeping-backend test races its own 200 ms limit and passed 3/5. Captures in docs/critiques/fixed-venue/after/.

## Merch orders on the site
Buy opens `/merch/<slug>`: size, quantity, name, email and phone, then the same UPI payment and proof as tickets. By the owner's decision orders are for pickup only, one product at a time, with stock per size. The amount and QR follow the quantity; the backend works out what is owed.
Products, prices, sizes and photos come from the dashboard (`src/lib/merch.ts`), refreshed the way event details are. `content.ts` keeps only the photos that came with the site, shown until staff upload their own.
The contact and payment fields moved from `TicketsPortal.tsx` to `PaidForm.tsx`, so both forms share them. The ticket form's HTML is identical before and after, at both widths, when empty, invalid and refused.
The availability row is gone from the product view: its button says Buy, Soon, Closed or Sold out, and sold-out sizes are struck through. No new effects.
Evidence: `scripts/merch.spec.ts`; compared at 1440x900 and 390x844; one full order run against a local backend with a faked email sender.

### Merch while orders are closed
As with tickets, the products stay on show and only the button changes: with Accept merch orders off it says Closed, and there is no form, UPI ID or QR. Until the backend has answered once, the page shows the two known products in that same state (`defaultCatalogue`) instead of an error.
[x] `scripts/merch.spec.ts`, plus the production build run against a backend without merch, at 1440 and 390.

### Ticket pages without a status badge
The badge above the Tickets title repeated what each card's status line and button say, and read Open when only one type was on sale. It is gone from the list and the form, whose panels already name every state. With no ticket types the list says Coming soon, which only the badge said before.
[x] Ticket and foundation tests on the production build; compared at 1440 and 390.
