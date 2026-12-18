# TEDxCUSAT 2026 "ANOMALY" — Story, Design System, Section Specs and Codex Prompts (v2)

This replaces the earlier plan. It does not reuse last year's effects (no ring of years, no tilted photo walls, no reaching hands, no eye). Everything here is derived from the theme and from your hero.

---

### Home lineup and archive revision

The ANOMALY speakers section shows the announcement status and links to Past speakers. Confirmed speakers appear in a visible roster with portraits where available and an explicit profile button. The Journey frame exit retains its dust transition. Floating previews, empty redaction rows and the redaction-to-Team handoff are retired.
After Team, Past speakers replaces the home ticket climax and venue interlude. It presents the verified Genesis roster in static photo cards with short bios. The final scroll transition carries dust from the archive edge into the footer lattice. Tickets remains accessible from navigation and its own route. This revision supersedes the affected Act 4, Act 6, T3–T6 and P6/P8 instructions below.

## 0. Why Codex's last output failed, and how this plan prevents it

| What went wrong | Cause | Fix in this plan |
|---|---|---|
| Plain "heading + paragraph + hairline" sections | The old prompts described process ("find elements, iterate"), not the actual design. An agent with no spec falls back to a template. | Every section below is specified: layout, motion, interaction, transition in and out. |
| Hero shader missing | The existing shader in the reference repo was not wired in; the figure rendered as a flat image. | The shader is **not rebuilt**. P2 is an integration task: locate the existing shader in the reference repo, port it faithfully, and prove with automated checks that it renders and animates like the original. Nothing else starts until it passes. |
| "Tickets: Booking details will be announced here." as a flat block | No empty-state design. | Every "not announced yet" state is designed as a feature (see Speakers and Tickets). |

**Rules for every prompt:** concrete spec, acceptance criteria, a "fails if" list, and a Playwright verification step. The agent must look at its own screenshots and reject its own work.

---

## 1. Research takeaways (what is current in 2026)

- **WebGL and shaders are now the main way award-winning sites are built.** Industry write-ups say most recent Awwwards Sites of the Day use Three.js as the core renderer, and several use hand-written shaders. Asian studios (Tokyo, Seoul) are leading the shader-heavy trend. Treat the exact figures as indicative, since they come from a marketing blog.
- **Effects are becoming a commodity** (no-code shader builders, React Bits-style libraries). Webflow's trend report calls "proprietary effects and styles" a trend: ownable visual treatments rather than stock ones. Implication: use library code as a starting point only. The hero shader is the exception: it already exists and is reused as-is. Write our own shaders only for the new pieces (dust, transitions, section effects).
- **Motion is standard.** GSAP is free (including plugins such as SplitText and ScrollTrigger), and scroll-driven storytelling and oversized, expressive typography are mainstream. Experimental navigation and "interactive 3D with hover" are called out repeatedly.
- **React Bits** has 100+ components in text animations, animations (cursors, image trails), backgrounds (particles, grid distortion) and components. Useful references: ScrambleText / DecryptedText, SplitText, Magnet, ImageTrail, GridDistortion, Particles, TextPressure, ScrollVelocity. **Its stock look is recognisable, and GlitchText is the RGB-split style you rejected**, so use it only as raw material and restyle heavily.
- **Accessibility and reduced motion are expected**, and a creative 404 page is a small, cheap signature.

Sources: [Webflow, 8 web design trends 2026](https://webflow.com/blog/web-design-trends-2026) · [Digidop, web design trends 2026](https://www.digidop.com/blog/5-web-design-trends-2025/index.md) · [Digital Strategy Force, immersive experiences and Awwwards 2026](https://digitalstrategyforce.com/journal/why-are-immersive-experiences-dominating-the-2026-awwwards/) · [React Bits](https://github.com/DavidHDev/react-bits) · [Awwwards](https://www.awwwards.com/)

---

## 2. The concept: "The Observer Effect"

**One-line story:** the site is a perfectly ordered system, and an anomaly keeps breaking it. The anomaly is visible wherever you are *not* looking. Wherever your cursor goes, the pattern resolves and is clean.

This single rule connects every section:

| Where | Observer rule in action |
|---|---|
| Hero | Smear and dust corrupt the figure. A soft circle around the cursor resolves it to clean detail. Letters of ANOMALY far from the cursor slip sideways in slices. |
| About | A lattice of crosses is perfectly ordered near the cursor and drifts and tilts at the periphery. One cross is permanently wrong. |
| Journey | A timeline with missing years. Gaps are dead frames that only resolve when you land on them. |
| Speakers | Names are redacted. The cursor decrypts one at a time. |
| Team | Photos are pixelated. The cursor is a resolution lens. |
| Tickets | The figure reforms from dust and faces you, and the pattern restores. |

**Visual material:** one thing only, **dust**. Dust particles are the loader, the transitions, the cursor trail, and the button hover states.

### Glitch vocabulary

**Allowed (the anomaly language):**
- **Slice shift:** horizontal bands of an element move sideways for 80–140 ms, then snap back.
- **Frame hold or stutter:** motion that steps instead of easing, using `steps()` or frame-quantised updates at about 12 fps.
- **Pixel-sort smear:** bright pixels dragged vertically into streaks.
- **Dither and halftone:** Bayer matrix 1-bit rendering.
- **Pixelation:** resolution lens.
- **Dropout:** dead pixels or dead frames.
- **Redaction bars:** black bars over text.
- **Character scramble:** mono text only, and it always settles.
- **Baseline drift:** exactly one element in a set is slightly wrong.
- **Scanline sweep:** a single line crossing the screen.
- **Film grain.**

**Banned:**
- RGB split, chromatic aberration, and the React Bits GlitchText look
- Neon cyberpunk, purple or blue gradients, VHS wobble overlays, matrix rain
- Glassmorphism, gradient-border cards
- Constant looping flicker. Anomalies are rare and deliberate, **at most one anomaly effect per viewport at a time.**

### Story arc

| Act | Section | Name on HUD | What the viewer feels |
|---|---|---|---|
| 0 | Loader | CALIBRATING | A system boots. Dust becomes the logo, then a face. |
| 1 | Hero | SUBJECT 00 | The anomaly appears. |
| 2 | About | BASELINE | Here is normal. Here is what normal looks like when it breaks. |
| 3 | Journey | ARCHIVE | Six past signals, and the gaps between them. |
| 4 | Speakers | SUBJECTS | Who is coming (redacted until announced). |
| 5 | Team | OBSERVERS | The people who make it. |
| 6 | Tickets | RESOLVE | Everything reforms into one action. |
| 7 | Footer | RESTORED | The pattern is back. One cell is still wrong. |

---

## 3. Design system

### Colour
`--bg #0E0D0F` · `--bg-2 #151317` · `--ink #EDECE7` · `--muted #8C8A86` · `--hair rgba(237,236,231,.12)` · `--red #E02D2D` (match the TEDx red from the logo SVG) · `--red-deep #4A0A0D` · `--red-hot #FF6A5C` (shader highlights only).
No other hues. No gradients except the hero shader ramp and soft red glows.

### Type (agent must test and decide in a type lab, then record in DESIGN.md)
- **Display:** wide or width-variable grotesk, so the width axis can be animated as an anomaly. Candidates (check that the axes exist): Anybody, Bricolage Grotesque, Unbounded, Syne; paid options if you have licences: Monument Extended, Neue Machina.
- **Body:** a quiet grotesk (Instrument Sans, Geist, Host Grotesk).
- **Mono for labels, indices, HUD, buttons:** Geist Mono, JetBrains Mono, Martian Mono.
- Max 2 families plus the mono. Display sizes use `clamp()` up to about 18vw for the hero word.

### Grid and frame
12 columns. 48px gutters on desktop, 20px on mobile. Hairline rules frame the page (as in your current demo). Section labels are mono, e.g. `03 — ARCHIVE`, top-left of each section.

### HUD (persistent, tiny)
- Bottom-left: `02 / BASELINE` (section index and name, with the name scrambling on change).
- Bottom-right: `FRAME 0420`, a scroll-derived counter that updates at about 12 fps in steps of 2 (the stutter).
- Right edge: a thin vertical red tick (as in your current demo) showing scroll position, moving in steps.
- Hidden on mobile except the section label.

### Cursor (desktop, fine pointer only)
- Default: a 9px crosshair "+", drawn with `mix-blend-mode: difference`.
- Over links and buttons: expands into 4 corner brackets that **lock on** to the element bounds (scanner targeting).
- Over media: brackets plus a mono label (`RESOLVE`, `VIEW`).
- Dust trail: 1 tiny particle every ~16 ms while moving, fading in 600 ms. Pooled, max ~40 live.
- The cursor position drives the Observer Effect through a shared `observer` store (`x, y, vx, vy`, smoothed).

### Buttons
- **Primary (Tickets, Reserve):** sharp corners, mono uppercase label (12px, tracking .12em), red fill.
  - Hover = **erode**: the red fill dissolves in 12px square cells, radiating from the point where the cursor entered, with random per-cell delay. Only a hairline red outline remains and the label inverts to red. On leave it reforms. Implemented with a small `<canvas>` inside the button or a mask of cells.
  - Magnetic pull up to 10px.
  - Press = 80 ms frame hold (scale .98 with `steps()`), plus 12 dust particles burst from the cursor via DustDirector.
  - Focus-visible = four corner brackets plus a 2px offset.
- **Secondary / text links:** the underline is **8 dashed segments**. On hover the segments slice-shift by ±2px for ~120 ms and lock into one continuous line. The arrow translates with `steps(3)`.
- **Nav links:** mono index (`01`) plus label. On hover the label scrambles for 6 frames, then settles. Active = a 4px red square.
- **Full-width CTA bar** (Tickets): see the Tickets section.

### Text effects
- **Section titles:** slice reveal. The title is split into 4 horizontal bands that slide in from alternating sides and snap together.
- **Paragraphs:** scroll-scrubbed word opacity (words resolve from 20% to 100% as you scroll). No whole-block fades.
- **Mono labels:** decrypt, which settles to the final text.
- **Rare "wrong letter":** at most one headline per viewport shows a single glyph swapped for a near-identical alternate, or baseline-shifted 6%, for ~300 ms, once, when it enters.
- **Variable-font drift:** the display font's width axis nudges ±6% on scroll velocity.

### Motion tokens
Easings: `expo.out` for reveals and `cubic-bezier(.76,0,.24,1)` for transitions. **No bounce or elastic.** Stutter uses `steps(n)`. Durations 0.5–1.2 s. Every effect has a `prefers-reduced-motion` equivalent (instant or short fade, no particles, static shader frame).

---

## 4. Section specs and transitions

### Act 0 — Loader (CALIBRATING)
**Timeline (6.4 s on every normal document load):**
1. Server HTML holds the page behind a solid calibration overlay while critical assets and fonts load. The timed loader starts at zero when ready. 0.0–0.6 seconds are black with mono `CALIBRATING` and a three-digit counter.
2. 0.6–3.0: dust drifts and gathers centre out into the TEDxCUSAT logo with cubic easing. The mark reads by about 2.6 s and the counter reaches 100 at 3.0 s.
3. 3.0–4.2: hold the clean logo. At 3.5 s, one 100 ms slice shift snaps back to the intact mark.
4. 4.2–6.2: fly directly into positions sampled from the composited hero. The particles adopt the figure's colour as they move. Beginning at 4.9 s, the shader resolves through speckles according to the particles' spatial arrival.
5. 6.2–6.4: release the pre-paint guard, drop the navigation, reveal ANOMALY in slices and settle the remaining edge dust. Release scrolling at 6.4 s.

One GSAP timeline owns the fixed beats. Returning home through client navigation bypasses calibration. SKIP becomes available at 1.5 s and collects the dust before handing off. Reduced motion uses a 1.2 s soft fade. Review modes are `?loader=full`, `?loader=slow`, `?loader=hold`, and **L** for the elapsed beat.

> TEDx branding rules restrict altering the TEDx logo. Check your TEDx organiser guide. Hold the unaltered mark outside the single scripted slice. Include the required licence line in the footer.

### Act 1 — Hero (SUBJECT 00)
- Layout as in your current demo: hairline frame, **ANOMALY** huge across the lower left, figure right of centre, overlapping the end of the word so the figure sits **in front** of the final letters (the shader canvas is transparent and above the DOM text).
- **The figure is the existing shader from the reference repo**, integrated as-is (P2). Its look (red smear, grainy dust edge) is the visual identity of the site and must not be redesigned. Only small additive hooks are allowed on top of it: a `uReveal` for the loader hand-off, loader-only `uArrivalMap` and `uRevealMode` for spatial arrival, a `uDissolve` for the scroll exit, and the observer-driven cursor interaction if the shader doesn't already have an equivalent.
- Small mono eyebrow: `THEME: ANOMALY • <date> • <venue>` from `content.ts`. Nothing else: no second paragraph, no duplicate buttons. One primary button (Tickets) in the nav, one text link below the word ("Explore speakers").
- Letters of ANOMALY far from the cursor occasionally slice-shift (every 6–9 s, one letter at a time). Letters near the cursor never do.

### T1: Hero → About
Scrolling drives `uDissolve` 0 → 1. The figure erodes bottom-up into dust that falls with slight downward bias. The dust migrates into the **About lattice**. ANOMALY slides left in 3 bands and exits.

### Act 2 — About (BASELINE)
- Left: the statement, set large in the display font with scroll-scrubbed word opacity. Use your real copy: *"TEDxCUSAT is an independently organized TEDx event at Cochin University of Science and Technology. With ANOMALY, we're exploring what becomes visible when familiar patterns break."* Do not add anything else.
- Right (or full-bleed behind): **the lattice**, a grid of small "+" marks (about 32×18). The marks are dust particles from the persistent layer, so they are physically the same dust as the hero.
  - Near the cursor: perfectly aligned and still.
  - At the periphery: marks drift, rotate and offset slightly with noise (never more than ~6px).
  - **One mark is red and permanently offset.** Hovering it shows `ANOMALY FOUND` in mono, once. It is the hidden delight, and it returns in the footer.
- Three tiny mono facts in a row (only real ones): `INDEPENDENT TEDx EVENT`, `COCHIN UNIVERSITY OF SCIENCE AND TECHNOLOGY`, `KOCHI, INDIA`.

### T2: About → Journey
The lattice rows collapse vertically into a single horizontal line, which becomes the **timeline ruler**. The statement words leave with frame-skipping (stepped opacity).

### Act 3 — Journey (ARCHIVE)
A pinned section driven by scroll, built like a video-editing timeline.
- **Ruler** along the bottom with year ticks (2019 → 2026), and a **red playhead** that moves as you scroll. Timecode above it reads `2019:00`.
- Above the ruler, a horizontal strip of **frames**, one per edition: huge year in mono, edition name, theme line, and 1–3 photos in hard-edged rectangles (no tilt, no rounded corners).
- **Gaps are dead frames.** Years with no edition (confirm: your list skips 2020 and 2025) show a dead frame: dithered static, and the playhead stutters (frame hold, 300 ms) as it crosses them. Don't invent a reason for the gap. Just label it `—`.
- **Scroll-velocity smear:** frame images stretch vertically with pixel-sort-style streaks in proportion to scroll speed and resolve when you stop.
- The last frame is the current edition: `2026 — ANOMALY`, unresolved (noise), with the playhead stopping at its edge.
- Click a frame → full-screen **contact sheet** of that edition's photos (vertical masonry, each photo resolving from pixelated to sharp as it enters the viewport). Close with Esc.
- Mobile: vertical list of frames, the playhead is a horizontal line that follows scroll.

### T3: Journey → Speakers
The frames compress into thin vertical slices that fall away as dust. **Redaction bars** wipe in left to right (like text being blacked out) and become the speaker index rows.

### Act 4 — Speakers (SUBJECTS)
- **Index layout:** a huge list. Each row: mono `SUBJ—01`, name in display font, role/org in mono at the right.
- **Not announced (current state):** names are redaction bars `████████`. Hovering a row scrambles the bar into random glyphs for 600 ms and settles back into a bar. A single line: `LINEUP LOCKED. ANNOUNCING SOON.` (or your wording). No fake people.
- **Announced:** names are real. The preview is a floating image plane that follows the cursor with inertia. On entering a row, it **dissolves in from a 1-bit Bayer-dithered version** into the full image with a dust-edged reveal mask. On leaving, it dissolves out.
- Click → full-screen subject view: dust-transition in, large portrait on the left (resolving), name, talk title, two-line bio, "Next subject" link. Esc closes.
- Mobile: stacked rows; tapping opens the subject view.

### T4: Speakers → Team
The last redaction bar pixelates (pixel size grows, then the section cuts) and the Team grid enters **pixelated** at 64px cells, then resolves as it crosses the viewport centre.

### Act 5 — Team (OBSERVERS)
- A dense contact-sheet grid of grayscale photos (5–6 columns desktop, 2 mobile). Name and role under each, in mono.
- **Resolution lens:** a shader (or canvas) pixelates each photo in proportion to its distance from the cursor. Pixel size is 1 at the cursor, up to ~40 far away. The grid is calm when you don't touch it, with a slow breathing between pixel sizes 24 and 32.
- Each photo is a DOM `<img>` underneath for accessibility and SEO. The lens canvas sits above.
- Group by role only if `content.ts` has roles.

### T5: Team → Tickets
The Team path-head releases dust into the persistent field. As Tickets enters, the particles gather into the hero figure silhouette. The background darkens to near-black and the existing red glow rises behind it.

### Merch route
- Home links to `/merch` from nav item 05 and a fixed, bracketed mono MERCH LIVE chip. Tickets remains the primary button.
- Merch uses grain, vignette and a 200-point ambient field. The catalog uses the verified products from `content.ts`, two columns on desktop and one on mobile, with five-band alternate images and a full-height product detail.
- Root navigation covers the old route with a dust sweep from the click over 600 ms. After the destination mounts and the visible images decode, a centre-out reveal runs for 700 ms. Back and forward use 300 ms total. Reduced motion uses a 200 ms cross-dissolve.

### Act 6 — Tickets (RESOLVE)
- The figure silhouette in dust fills the background, resolved.
- A **full-width CTA bar** across the lower third: hairline border, 25vh tall, label "Reserve your seat" at ~8vw with an arrow. Hover: **erode** fill radiating from the cursor entry point, dust particles from DustDirector line the bar's border, and the label inverts. Press: dust burst, then the link-out.
- Status in `content.ts`: `soon | open | soldout`.
  - `soon`: the bar reads "Booking details will be announced here" in the same large style, with a mono "Notify" email link.
  - `open`: as above.
  - `soldout`: bar disabled, mono `SOLD OUT`.
- Event date, venue and time in mono. Nothing else.

### T6: Tickets → Footer
The figure collapses to dust that drifts upward and settles into the **lattice** again, now in the footer. The pattern is restored.

### Act 7 — Footer (RESTORED)
- Contact (`outreach@tedxcusat.in`, Instagram, LinkedIn) as large links with the dashed-underline hover.
- Mono row: local Kochi time (live), `BACK TO TOP`. Back to top sweeps the dust upward and scrolls with a custom ease.
- The licence line required by TED.
- One red offset cross in the lattice again (the anomaly never leaves).

### Extras (cheap, high polish)
- **404 page:** `ANOMALY DETECTED`, the lattice with a missing cross, a link home.
- **Menu (mobile):** full-screen index list, dust field behind.
- **Optional sound (off by default, toggle in nav):** a soft low hum and a tiny tick on hover. Build last.

---

## 5. Technical architecture

- **Next.js (App Router) + TypeScript**, GSAP + ScrollTrigger + SplitText, Lenis, Three.js (vanilla, no R3F) for the persistent canvas. OGL or raw WebGL for small section canvases (Journey strip, Team lens, Speaker preview). Playwright for verification. Pin versions.
- **`/src/gl/Experience.ts`:** owns one fixed full-screen canvas (z-index between the background and the content, `pointer-events: none`), one renderer, one RAF loop, DPR capped at 2 (1.5 on mobile), and visibility pause.
- **`HeroShader`:** a wrapper around the **existing shader ported from the reference repo** (same GLSL, same texture handling), mounted on a plane in the persistent canvas.
- **`DustDirector`:** a stateless GPU particle system. Each particle has `aFrom`, `aTo`, `aDelay`, `aSeed`. The vertex shader computes `pos = mix(from, to, ease(t - delay)) + curlNoise * sin(pi * t) * amp + observerPush`. The director owns **targets** generated on the CPU from images, SVGs and procedural layouts: `logo`, `figure`, `lattice`, `ruler`, `scatter`, `footerLattice`. Transitions: copy `to` into `from`, upload the new `to`, tween `uT` 0 → 1 (or drive it with scroll). 40k particles on desktop, 14k on mobile (detect with GPU tier and frame time, then degrade).
- **`observer` store:** a smoothed pointer (`x, y, vx, vy`, in px and in uv), read by shaders, DOM effects and the cursor. Idle on touch devices (use the last tap position).
- **Section canvases** mount on IntersectionObserver and dispose when out of view.
- **Content:** everything in `/src/content/content.ts`. No invented content, only `TODO:` placeholders.
- **Performance budgets:** initial JS under 250 KB gz before the WebGL chunk, WebGL lazy-loaded, LCP under 2.5 s on 4G (the loader counts), 60 fps on a mid-range laptop, 30+ fps on a mid-range phone with reduced particles.
- **Accessibility:** loader skippable, `prefers-reduced-motion` branches, DOM text always present under canvases, visible focus, contrast AA.

---

## 6. Codex setup

Create these first (paste the contents into the repo, or add them to `AGENTS.md` if your Codex version has no skills):

**`AGENTS.md` (repo root)**
```md
# TEDxCUSAT 2026: ANOMALY
Read /docs/PLAN.md (this plan) before any task. It is the source of truth.

## Non-negotiable
- Concept: "The Observer Effect". Clean where the cursor is, corrupted elsewhere. Material is dust.
- Glitch vocabulary is limited to: slice shift, frame hold/stutter, pixel-sort smear, dither/halftone, pixelation, dropout, redaction, scramble (mono only), baseline drift, scanline sweep, grain.
- BANNED: RGB split/chromatic aberration, neon cyberpunk, VHS overlays, purple/blue gradients, glassmorphism, rounded gradient cards, bounce easing, constant flicker loops, Lorem/fake content.
- Never reuse last year's tedxcusat.in effects (ring of years, tilted photo walls, hands, eye).
- The hero shader ALREADY EXISTS in the reference repo. Do NOT rewrite or "improve" it. Port it faithfully. Any change must be additive (new uniforms/hooks) and logged in /docs/DESIGN.md with before/after captures proving the look is unchanged at default values.
- All copy from /src/content/content.ts; missing = `TODO:` placeholder. Never invent speakers, dates, quotes, stats.
- Max one anomaly effect per viewport at a time. Every effect has a reduced-motion branch.
- Library code (React Bits etc.) is raw material only. If the result looks like the library demo, it fails.

## Process
- Work phase by phase. After each phase run `npm run verify` and Playwright screenshots (1440, 1920, 390) and, for WebGL, frame captures over time.
- Launch Chromium with: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist, so WebGL renders headless.
- Look at your own screenshots and write a critique in /docs/critiques/<phase>.md: list at least 5 things that look generic or off-theme, fix them, re-capture. Repeat up to 3 rounds.
- A phase is not done until every ACCEPTANCE item is checked in /docs/critiques/<phase>.md with evidence (file path of screenshot or test output).
- Commit per phase. Log decisions in /docs/DESIGN.md.
```

**Skills** (use your Codex skills folder, or paste as sections in `AGENTS.md`): `glsl-shader-work` (write GLSL from scratch, expose uniforms, build a debug page `?debug=<name>` that renders it alone with sliders, verify non-blank via pixel stats), `scroll-choreography` (GSAP + Lenis + ScrollTrigger patterns, one timeline per transition, scrub vs trigger), `dust-particles` (stateless GPU morph targets, sampling images and SVGs to point sets, pooling).

---

## 7. Prompts (paste one at a time, in order)

### P0 — Reset and foundations
```
Read AGENTS.md and /docs/PLAN.md fully.

CONTEXT: The existing repo has a throwaway first attempt (plain sections, no shader). Keep: the hero subject image (find it in /public), the logo SVG, any reusable content, AND the existing hero shader code (in the reference repo and/or the current repo: find it, do not rewrite it). Rebuild everything else.

TASKS
1. Move the plan into /docs/PLAN.md. Create /docs/DESIGN.md (decision log), /docs/critiques/.
2. Create /src/content/content.ts with typed structures: event {title:'ANOMALY', date, venue, status:'soon'|'open'|'soldout', ticketUrl}, about {statement}, editions[] {year, name, theme, photos[]}, speakers[] {name, role, org, talk, bio, photo}, team[] {name, role, photo}, merch[] {name, price, images[], url}, contact {email, instagram, linkedin}. Prefill ONLY real values from the existing site: about statement, editions 2019 Un-Quintessential, 2021 Pause. Reset. Restart., 2022 Transcendence: Beyond All Bounds, 2023 Divergence: Reframing Radicals, 2024 Kaleidoscope: Alchemy of Voices, 2026 Genesis: From Concept to Impact, email outreach@tedxcusat.in. Everything else = 'TODO:' strings. Do NOT invent the event date; leave TODO.
3. Set up Next.js (App Router, TS), GSAP (ScrollTrigger, SplitText), Lenis, Three.js, Playwright. Pin versions.
4. Implement tokens (colour, type scale, spacing, easings) as CSS variables per PLAN section 3.
5. TYPE LAB at /app/lab/type (not linked): render the word ANOMALY at huge size, a section title, body copy, mono label, button label and the date line for 4 display candidates x 3 body x 2 mono. Include a toggle that animates the width axis where the font supports it. Capture screenshots, score on: fits anomaly, legibility, character, performance. Pick ONE display + ONE body + ONE mono, verify licences, self-host with next/font, subset, preload. Log in DESIGN.md.
6. Build /app/lab/tokens to show colour and type tokens.
7. Add scripts: dev, build, verify, shots (screenshots at 1440/1920/390), frames (captures N frames over time of a given URL with swiftshader flags).

ACCEPTANCE: build passes; type lab screenshots exist; DESIGN.md contains the font decision with reasons; content.ts has no invented facts.
FAILS IF: any default Inter/Roboto/system font is used for display; any invented content.
```

### P1 — Global infrastructure: scroll, cursor, HUD, observer, buttons
```
Implement the global layer from PLAN section 3. No section content yet; use a lab page /app/lab/global with test blocks.

1. LENIS + GSAP: one Lenis instance synced to gsap.ticker; ScrollTrigger reads Lenis scroll; clean up on unmount; expose a useScrollVelocity() hook (smoothed).
2. OBSERVER STORE (/src/lib/observer.ts): smoothed pointer {x,y,u,v (0-1 uv),vx,vy}; lerp 0.18; updated per RAF; on touch devices use last touch position and decay velocity.
3. CURSOR: 9px crosshair '+' with mix-blend-mode:difference. States via data attributes on elements: data-cursor="link" -> expands to 4 corner brackets that lock to the element's bounding rect with a 0.35s expo.out tween; data-cursor="media" -> brackets + mono label from data-cursor-label; hidden on coarse pointers. Dust trail: object-pooled DOM or canvas particles, 1 per ~16ms while moving, 600ms fade, max 40.
4. HUD: bottom-left '02 / BASELINE' (section name scrambles on change, driven by ScrollTrigger sections), bottom-right 'FRAME 0420' updated at 12fps in steps of 2 from scroll px, right-edge thin red tick showing progress in stepped motion. Mobile: section label only.
5. BUTTONS (PrimaryButton, TextLink, NavLink) exactly as in PLAN section 3:
   - PrimaryButton erode hover: a <canvas> (or CSS mask) with 12px cells covering the red fill; on pointerenter compute each cell's delay = distance to entry point * k + random*0.08; cells turn transparent over 0.25s; hairline red outline stays; label inverts to red; on leave reverse. Magnetic pull <=10px with gsap.quickTo. Press = 80ms frame hold (scale .98, steps(1)) + emit dust burst event 'dust:burst' {x,y} (DustDirector will listen later). Focus-visible = corner brackets.
   - TextLink: underline is 8 dashed segments. Hover: segments slice-shift +-2px randomly for 120ms then lock into a continuous line. Arrow translate with steps(3).
   - NavLink: mono index + label; label scrambles 6 frames then settles; active = 4px red square.
6. TEXT UTILITIES: SliceReveal (title split in 4 horizontal bands sliding in from alternating sides, snapping together), WordScrub (words go 20%->100% opacity by scroll scrub), Decrypt (mono text scramble that always settles), WrongLetter (at most once per viewport, swaps one glyph with a near-identical one or shifts its baseline 6% for 300ms).
7. Reduced-motion branch for every one of the above.
8. Banned: RGB split, bounce easing.

VERIFY: Playwright video/frames of: button hover entering from left vs right (erode should start from different sides), link hover, nav hover, cursor lock-on. Save to /docs/critiques/P1/.
ACCEPTANCE: each effect has a captured sequence proving it works; keyboard focus visible; reduced-motion verified; no layout shift.
FAILS IF: the erode looks like a plain background fade; the cursor is a default circle follower; any effect loops constantly.
```

### P2 — Hero shader integration (gate for everything else)
```
The hero shader ALREADY EXISTS in the reference repo: <PASTE REPO URL / FOLDER AND SHADER FILE PATHS HERE>. Your job is to INTEGRATE it correctly into this project. Do NOT rewrite it, simplify it, "clean it up" or substitute a different effect.

STEP 1 - AUDIT (write /docs/critiques/P2/audit.md before touching code)
- Locate the shader source (GLSL/TSL/inline strings), the JS/TS that drives it (renderer, geometry, uniforms, RAF, resize, pointer handling), the textures/assets it loads and their paths, and its dependencies (three / ogl / regl / curtains / custom).
- List every uniform with: name, type, default, who updates it, and what it visibly does.
- Note the render setup: camera, plane sizing, DPR handling, alpha/premultiplied-alpha, colour space, tone mapping, blending.
- Run the reference version as-is (its own dev script) and capture reference frames at t=0, 1, 2, 4s and with the cursor in 3 positions. These are the GOLDEN FRAMES in /docs/critiques/P2/golden/.

STEP 2 - PORT FAITHFULLY
- Bring the shader and its driver into /src/gl/HeroShader.ts (+ .glsl/.frag/.vert files). Keep the GLSL byte-identical where possible. Match the dependency (if it uses three.js, use three.js; do not swap libraries).
- Mount it in the persistent canvas from /src/gl/Experience.ts: transparent background, canvas ABOVE the DOM ANOMALY headline so the figure overlaps the end of the word, pointer-events:none, DPR capped at 2, resize handling, pause when the tab is hidden.
- Use the same input texture(s) as the reference (copy to /public/hero/). If the reference expects a particular format (alpha cutout, depth map, mask), keep it. If an asset is missing, STOP and tell me exactly which file is missing; do not substitute a photo or generate one.
- Place and size the plane: right ~55% of the hero on desktop, centred on mobile, bottom-anchored to the hero frame, preserving the reference's aspect/fit logic.
- Pointer: feed the reference's mouse uniform from the shared observer store (/src/lib/observer.ts) so behaviour matches the reference.
- A debug route /?debug=hero renders the plane alone on #0E0D0F.

STEP 3 - ADDITIVE HOOKS ONLY (and only if the reference lacks them)
- uReveal (0..1): global alpha multiplier using the shader's own noise/speckle for the threshold so the loader hand-off resolves from speckles, not a flat fade. Default 1 = identical output to the reference.
- uDissolve (0..1): scroll-driven exit that erodes the figure bottom-up into speckles. Default 0 = identical output.
- If the reference already has equivalents (reveal, dissolve, mouse lens), wire to those instead of adding new ones.
- Prove with a pixel-diff that at defaults (uReveal 1, uDissolve 0) the output matches the golden frames within tolerance.

STEP 4 - DOM INTEGRATION
- ANOMALY headline in the chosen display font, huge, lower-left, rendered UNDER the canvas so the figure overlaps its final letters. Letters are individual spans. Every 6-9s one letter far from the cursor slice-shifts in 3 horizontal bands for ~120ms; letters within 22% viewport width of the cursor never do.
- Keep only: hairline frame, nav, mono eyebrow (THEME: ANOMALY • date • venue from content.ts), one TextLink 'Explore speakers'. Remove the old hero's duplicate buttons, speaker switcher, upload button, 'Tweak Shader' and audio toggle.
- ScrollTrigger on the hero scrubs uDissolve 0 -> 1 across the hero's exit (T1 in the plan).

STEP 5 - VERIFY (npm run verify:shader must exist and pass)
- Launch Chromium with --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist.
- (a) Not blank: >8% of canvas pixels differ from the background.
- (b) Matches golden: structural similarity (SSIM) vs the golden frames above a threshold you choose and justify; report the numbers.
- (c) Animated: two captures 600ms apart differ by >0.5% of pixels.
- (d) Pointer reacts: capture with the mouse at two positions; the images differ in the region around the pointer.
- (e) Hooks: with uDissolve .6 the non-background pixel count drops >25%; with uReveal 0 the canvas is transparent.
- (f) Overlap: a screenshot of the hero shows the figure in front of the last letters of ANOMALY.
- Save a side-by-side contact sheet (reference vs ours) to /docs/critiques/P2/ and log any deviations in /docs/DESIGN.md.

ACCEPTANCE: all checks pass; side-by-side shows the same look as the reference; no rewritten shader code except the logged additive hooks.
FAILS IF: the figure is a flat image or a tinted photo; the shader was re-implemented from scratch or visibly differs from the reference; the canvas is behind the headline; the mouse does nothing; the reference assets were replaced by stand-ins.
```

### P3 — DustDirector and the loader
```
Build the persistent dust system and the loader (PLAN Act 0).

1. /src/gl/DustDirector.ts using the same canvas as Experience. Stateless GPU particles: attributes aFrom (vec3), aTo (vec3), aDelay (float), aSeed (float), aTint (float). Vertex shader: t = clamp((uT - aDelay) / (1. - aDelay*.5), 0., 1.); e = easeInOutCubic(t); pos = mix(aFrom, aTo, e) + curlNoise(vec3(aFrom.xy*.002, uTime*.1+aSeed))*sin(3.14159*e)*uAmp + observerPush; point size 1.2-2.4px * DPR, depth fading. Fragment: soft round point, off-white with ~12% of particles tinted red (aTint) and brightness varied. observerPush: particles within radius R of the observer move away smoothly and return (spring-like) - implemented in the shader from uMouse and uMouseVel.
2. Target generators in /src/gl/targets/: fromSVG(svgUrl, count) -> samples filled pixels of the logo drawn to an offscreen canvas; fromImageAlpha(pngUrl, count, weightByLuminance) -> samples alpha>0.5 pixels, denser where luminance is higher; lattice(cols, rows, bounds) -> points in a cross grid; ruler(width, ticks) -> a horizontal line of points plus tick marks; scatter(); each returns Float32Array. Particle counts: 40k desktop, 14k mobile, chosen by a quick GPU benchmark (render 60 frames, measure) with fallback to 8k.
3. director.goTo(targetName, {duration, ease, delayBy:'center'|'edge'|'random'}) and director.scrub(from, to, progressGetter) for scroll-driven transitions. Event listeners: 'dust:burst' {x,y} spawns a short burst of 60 particles from that screen point that fade over 700ms.
4. LOADER (/src/components/Loader.tsx) follows Act 0. Critical assets gate the fixed-time GSAP timeline. Render logo transitions through the shared DustImage. The hero uses the additive uReveal hook from P2.
5. Show the original lockup during the hold outside the 100 ms slice.

VERIFY: use the harness clock at t=0,0.6,1.5,2.6,3.3,3.8,4.4,5.0,5.6,6.1,6.5 s on desktop and mobile. Verify mask IoU > 0.6 on the hold, recognize the dust silhouette at 5.6 s, and compare consecutive hand-off frames for discontinuities. Record visible-to-handoff timing and the pre-paint wait for each load profile in /docs/critiques/loader-r2.md.
ACCEPTANCE: 6.4 s on every normal document load, continuous skip, native scrolling and Lenis released once on completion.
FAILS IF: particles just fade in at their target; the figure appears before it is formed; the logo is distorted when held.
```

### P4 — About (BASELINE) and the T1/T2 transitions
```
Build About per PLAN Act 2 and transitions T1 (hero->about) and T2 (about->journey).

1. Layout: section label '02 - BASELINE' mono; statement left, ~8 columns, large display type, WordScrub; three mono facts row (real facts only).
2. LATTICE: use DustDirector target lattice(32,18). Cross marks are the same dust particles as the hero, so T1 is physical: during hero exit, as uDissolve goes 0->1, director scrubs from 'figure' to 'lattice' with delayBy 'edge'. Gravity bias: add uGravity to the vertex shader during this scrub so particles fall before settling.
3. Observer rule: in the About state, add per-particle periphery drift to the vertex shader: drift = noise(aSeed, time) * uDrift * smoothstep(R, R*2.5, distanceToObserver); marks near the observer have drift 0 and exact alignment; far marks wander up to 6px and rotate (render as '+' using gl_PointCoord in the fragment shader, rotating by aSeed*drift).
4. The ANOMALY CROSS: one cross is red, permanently offset ~9px diagonally, 1.6x size. Hover (hit-test in JS against its screen position) shows mono label 'ANOMALY FOUND' next to it once, then it stays highlighted. Keep a tiny counter 'FOUND 1/1' in the HUD after discovery.
5. T1: ANOMALY headline slides left in 3 bands and exits; HUD label scrambles to BASELINE.
6. T2: scrub director from 'lattice' to 'ruler' with a vertical collapse (rows compress to y=ruler baseline, tick marks emerge). Statement words leave with stepped opacity (steps(4)).
7. Mobile: lattice 16x10, no hover; tapping the red cross reveals the label.

VERIFY: frames of T1 at scroll 0%, 25%, 50%, 75%, 100% of the transition; frames of the lattice with the mouse at three positions showing alignment near the cursor and drift far; proof the red cross hit-test works.
ACCEPTANCE: the figure visibly turns into the lattice (no cut); the lattice reacts to the cursor; the statement is scroll-scrubbed.
FAILS IF: the lattice is a CSS background; T1 is a crossfade; additional paragraphs of copy appear.
```

### P5 — Journey (ARCHIVE) timeline
```
Build Journey per PLAN Act 3 as a pinned, scroll-driven timeline.

1. Pin the section with ScrollTrigger (scrub, ~400vh of scroll length). Bottom: the RULER (from the director's 'ruler' state, ticks for 2019..2026, 1 tick per year with quarter-ticks), red PLAYHEAD line, timecode above it formatted 'YYYY:DD' that advances in steps.
2. FRAMES: a horizontal strip translating with scroll. One frame per year from 2019..2026 whether or not it has an edition. Editions come from content.ts. A frame with an edition: large mono year, edition name (display font), theme line, 1-3 photos as hard-edged rectangles (no tilt, no radius, no shadow). If photos are TODO, render a flat #151317 block with a mono 'PHOTO PENDING'.
3. DEAD FRAMES (years without an edition, derived from the data, currently 2020 and 2025): render a Bayer-dithered noise tile (WebGL/canvas, animated at 6 fps) with the label '-'. When the playhead crosses a dead frame, frame-hold the scroll-driven motion for 300ms (visually stutter, do NOT block the scroll) and emit a 20-particle dust puff. Do not state a reason for the gap.
4. SCROLL-VELOCITY SMEAR: frame images are drawn by a small WebGL canvas (OGL or raw) with a fragment shader that reuses the streak/smear function extracted from the existing hero shader (extract it into a shared GLSL chunk without changing the hero's output; use fewer taps here for cost) with intensity = clamp(abs(scrollVelocity)*k). Images resolve fully when scroll velocity -> 0.
5. FINAL FRAME 'ANOMALY' (current edition): noise-unresolved tile with the date from content.ts and a TextLink 'Tickets'. The playhead stops at its leading edge.
6. CLICK A FRAME -> contact-sheet overlay: dust transition in (director burst + clip-path), vertical masonry of that edition's photos, each photo resolves from 32px pixelation to sharp as it enters the viewport centre, Esc closes, focus trapped, scroll locked.
7. Mobile: no pin; vertical list of frames; playhead is a horizontal bar that follows scroll.
8. Cursor over frames: data-cursor="media" with label 'VIEW'.

VERIFY: frames at playhead positions 2019, 2020 (dead), 2022, 2025 (dead), 2026; a fast-scroll capture showing smear then rest capture showing resolved; overlay open/close.
ACCEPTANCE: it reads as a timeline editor, not a slider; dead frames are visible and distinct; smear tied to velocity.
FAILS IF: it looks like a carousel; photos are tilted; any ring or eye motif appears.
```

### P6 — Speakers (SUBJECTS) with the redacted state
```
Build Speakers per PLAN Act 4 and transition T3 (journey->speakers).

1. T3: the frames compress into thin vertical slices (scaleX -> 0.02 stagger) that fall with the dust director 'scatter' target; redaction bars wipe in left->right (clip-path) and become the index rows.
2. INDEX ROW: mono 'SUBJ-01', name in display font (huge, one line, ellipsis not allowed: reduce size to fit), role/org mono right-aligned, hairline between rows.
3. REDACTED STATE (speakers[] empty or entries flagged hidden): each row shows a solid #EDECE7 bar the width of a plausible name, rendered as '████' blocks of different lengths. On hover, the bar scrambles to random glyphs for 600ms and snaps back. Below the list a single mono line from content.ts (TODO text if empty). No fake people.
4. ANNOUNCED STATE: names are real. Hover/focus -> a floating preview plane follows the cursor with inertia (lerp .12), size ~22vw, 4:5. Entry effect: the image first appears as a 1-bit Bayer-dithered (8x8) version, then dissolves to the full image using a noise-threshold mask with a dust-speckled edge (reuse the edge-speckle function from the existing hero shader as a shared GLSL chunk), 450ms; exit reverses. Use a small WebGL canvas; fall back to CSS opacity if WebGL is unavailable.
5. CLICK -> subject view: full-screen, portrait left (resolves from dithered), name, talk title, <=2 line bio, 'Next subject' TextLink, Esc to close, focus trap, URL hash updates (/#subject-slug).
6. Mobile: rows stack, tap opens subject view, no floating preview.
7. Provide a dev flag ?speakers=mock that fills 6 mock speakers with placeholder gray portraits to test the announced state; mock data must be visibly marked 'MOCK' and excluded from production builds.

VERIFY: capture redacted hover scramble frames; with ?speakers=mock capture dither->resolve frames and the open subject view.
ACCEPTANCE: both states look intentional and premium; the empty state is a feature, not a placeholder.
FAILS IF: the empty state is a paragraph; there are cards with rounded corners/glass; mock data can ship to production.
```

### P7 — Team (OBSERVERS) resolution lens, and T4
```
Build Team per PLAN Act 5 and transition T4.

1. DOM: grid of figure elements (img + mono name + mono role) for accessibility/SEO, 5-6 cols desktop, 2 mobile.
2. LENS CANVAS: a single canvas overlay (one WebGL context, texture atlas of all team photos built at load, max 4096 atlas) with a fragment shader per cell (draw one quad per photo aligned to DOM rects, update on scroll/resize). pixelSize = mix(1., 40., smoothstep(rNear, rFar, distanceToObserver)); uv = (floor(uv*gridRes)+.5)/gridRes where gridRes = textureRes / pixelSize; grayscale with slight contrast. At rest (no pointer) cells breathe between pixel sizes 24-32 with per-cell phase offset.
3. T4: entry state is pixelSize 64 for all cells; as the section crosses the viewport centre, pixelSize eases to the resting values (scroll scrubbed).
4. Hover on a cell: pixelSize -> 1 within a radius; the name shows decrypt effect; data-cursor="media" label 'RESOLVE'.
5. Touch devices: no lens; cells resolve one by one as they enter the viewport.
6. Reduced motion: static grayscale photos, no pixelation.
7. If photos are missing, render #151317 tiles with initials in mono; never stock photos.

VERIFY: frames of the grid at rest, with the cursor in the centre, and mid-T4; test atlas building with 12, 24 and 40 photos; confirm DOM images stay for accessibility.
ACCEPTANCE: it feels like focusing a lens; one canvas only; 60fps with 40 cells.
FAILS IF: 40 canvases; pixelation is a CSS filter; photos stay blurry when hovered.
```

### P8 — Merch route, Tickets, Footer, and T5–T6
```
Build the Merch route and the last two home sections.

T5 Team → Tickets: the Team path-head supplies dust to the centred figure (scaled 1.6x). The background eases to #050405 and the red glow rises behind the figure. Observer repel stays active.

MERCH: use the separate route described above and the shared footer. The figure and calibration are home-only.

TICKETS (Act 6): full-width CTA bar across the lower third, 25vh tall, hairline border, label at ~8vw with an arrow. Hover: the PrimaryButton erode generalised to this bar (cells 24px), dust particles line the border (director 'border' target generated from the bar rect, 3k particles), label inverts. Press: dust burst then navigate to the ticket url. Status handling soon/open/soldout per PLAN. Event date/venue/time in mono above the bar. Nothing else.

T6 tickets->footer: the figure collapses to dust drifting upward and settles into the 'footerLattice' target (same lattice as About, smaller, bottom band), with the red offset cross again.

FOOTER (Act 7): large email/Instagram/LinkedIn links (TextLink style), mono row with live Kochi time (Asia/Kolkata, updates each second), 'BACK TO TOP' which sends dust upward and scrolls with ease 'cubic-bezier(.76,0,.24,1)' over 1.6s, and the TED licence line.

EXTRAS: 404 page ('ANOMALY DETECTED', lattice with a missing cross, link home). Mobile menu: full-screen index list (01 Theme.. etc) with dust behind, scramble on hover/tap.

VERIFY: frames of T5, T6 and the Merch route transition, hover states of the Tickets bar in all three statuses (use ?status=open|soon|soldout debug param, excluded from production).
ACCEPTANCE: Tickets feels like the climax; footer feels calm; no dead ends.
FAILS IF: Tickets is a paragraph plus button; the Team to Tickets gather is a fade; the footer is a generic link list.
```

### P9 — Navigation and page frame
```
Implement the nav and page frame.
- Fixed header: TEDxCUSAT logo left (never animated or altered), links About, Journey, Speakers, Team, Merch, Tickets (Tickets is the PrimaryButton). Hairline under the header as in my current demo.
- Hide on scroll down, show on scroll up (stepped 3-frame slide), always visible near the top.
- Active link follows sections via ScrollTrigger; the 4px red square moves with a stepped slide.
- Lenis anchor scrolling: clicking a link triggers a scroll with 1.4s custom ease; the HUD label scrambles on arrival.
- Mobile: a menu button (mono 'MENU'), opens a full-screen index list.
- Keyboard: skip link, focus order, visible focus.
VERIFY frames for hide/show and anchor scroll. ACCEPTANCE: nav never overlaps hero text; links reachable by keyboard.
```

### P10 — Polish pass (motion, coherence, performance, accessibility)
```
Act as an Awwwards jury member and a performance engineer.

1. COHERENCE AUDIT: for every section, list which anomaly effect is active, confirm there is at most one per viewport, and confirm the Observer rule is visible. Write /docs/critiques/P10-coherence.md.
2. TRANSITION AUDIT: record the whole page scroll at 1440x900 as frames every 100ms; verify each transition T1–T6 is physically continuous (dust moves, nothing pops). List any cut and fix it.
3. SPEED: Lighthouse mobile >= 85; bundle analysis; WebGL chunk lazy; DPR caps; particle counts adapt to measured frame time (drop 25% when avg frame >20ms for 2s); dispose GL resources on unmount; pause RAF when the tab is hidden.
4. ACCESSIBILITY: reduced-motion verified for loader, hero shader (static frame), dust (off), cursor (off), HUD (static); contrast AA; keyboard through the whole page; aria-labels for canvases (aria-hidden) and DOM text equivalents; loader announced with aria-live.
5. CROSS-BROWSER: Safari iOS WebGL (precision, float textures), Firefox; fallbacks if floating-point textures are unavailable.
6. EDGE STATES: no JS, WebGL unavailable (static hero image with CSS grain, no particles), very wide (2560+), very small (320).
7. REMOVE lab routes and mock data from production builds.
8. Output /docs/QA-report.md with before/after numbers.
```

### Reusable critique prompt (use after any phase)
```
Open the latest screenshots/frames of [section]. Critique as a harsh Awwwards jury member against /docs/PLAN.md: (1) does it follow the Observer rule? (2) is there any banned effect (RGB split, glass, bounce)? (3) does anything look like a template or a library demo? (4) is there any copy that isn't real? (5) is the transition in/out physically continuous? List at least 5 issues with evidence, fix them, re-capture, and compare before/after. Max 3 rounds. Update /docs/DESIGN.md.
```

---

## 8. Things only you can supply

- **Event date, venue, ticket link and status** (the demo's "Oct 24, 2026" has passed).
- **Hero subject cutout** (transparent PNG, 2000px+ tall) and the **TEDx CUSAT logo SVG**.
- **Where the existing shader lives:** the repo URL or folder, and the file(s) that contain it. Put the path at the top of your P2 message.
- **Past-event photos** per edition, team photos and roles, speaker data when announced, merch products.
- **Confirm the editions list**: 2020 and 2025 are shown as dead frames. If an edition happened in either year, give Codex the details.
- **TEDx brand rules:** confirm the logo can be shown forming from dust (it ends unaltered), and include the required licence line.

## 9. Suggested order and checkpoints

1. P0, P1 → review the type lab and button/cursor captures.
2. **P2 (hero shader integration)** → **do not continue until the hero matches the reference shader's look.** Everything else inherits its look.
3. P3 (dust and loader) → review the loader frames.
4. P4–P8 in order, reviewing the transition frames after each.
5. P9, P10.

If a phase disappoints, give feedback in plain words ("smear too soft", "dust too fast", "loader too long") and paste the critique prompt. Don't let Codex move on until the acceptance items are checked.