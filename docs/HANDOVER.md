# TEDxCUSAT "ANOMALY" Website: Handover Context

**Purpose:** give a new team member, or their agentic tools (Codex, Claude Code, Cursor and similar), everything needed to continue this project without breaking its design language, animation style, story or constraints.

**How to use this file**
1. Save it as `/docs/HANDOVER.md` in the repo.
2. Copy **Part A** (the agent rules) into the repo-root `AGENTS.md` (and `CLAUDE.md` if you use Claude Code). Keep that file short. Long instruction files get skimmed, so the detail stays in Part B.
3. Every agent session starts with: "Read AGENTS.md and /docs/HANDOVER.md before doing anything."
4. The owner fills in **Section 14** before handing over.

> **Honesty note.** This file was written from the design decisions, prompts and feedback in the original build conversation. The author did not have the repository in front of them. Section 11 separates what is a firm decision from what is "built, but verify in the repo". Do not trust any status line without checking the code.

---

# PART A: AGENT RULES (paste into AGENTS.md)

```md
# TEDxCUSAT 2026: ANOMALY (agent rules)
Read /docs/HANDOVER.md (full context) and /docs/DESIGN.md (decision log) before any task.

## What this is
Official website for the TEDxCUSAT "ANOMALY" event (Cochin University of Science and Technology, Kochi).
Goal: Awwwards-level: sleek, minimal, cinematic, dark. Everything must feel connected and intentional.

## The concept: "The Observer Effect"
The site is a perfectly ordered system that an anomaly keeps breaking. The pattern is CLEAN where the cursor is, and CORRUPTED where it is not. The one visual material is DUST. Every section is a variation on this rule.

## Do not break these
1. The hero shader was ported from a reference repo and is a PROTECTED ASSET. Do not rewrite, "improve" or replace it. Changes must be additive (new uniforms/hooks), logged in DESIGN.md, with proof that the default output is unchanged.
2. Glitch vocabulary is LIMITED to: slice shift, frame hold / stepped motion (~8-12 fps feel), pixel-sort smear, ordered dither / halftone, pixelation, dropout, redaction bars, character scramble (mono text only, always settles), baseline drift, scanline sweep, film grain.
3. BANNED: RGB split / chromatic aberration, neon / cyberpunk, VHS wobble overlays, purple or blue gradients, glassmorphism, rounded gradient cards, bounce/elastic easing, constant flicker loops, matrix rain.
4. At most ONE ambient anomaly effect active at a time (shared scheduler, 6 s minimum gap).
5. Never reuse effects from last year's site (tedxcusat.in): no ring of years, no tilted photo walls, no reaching hands, no eye.
6. Never invent content: no speakers, quotes, dates, stats, tiers, prices, bios, captions. Missing data = `TODO:` in content.ts, rendered as `TBA` through the `tba()` helper. A raw "TODO" must never appear on screen.
7. Palette is fixed (see HANDOVER Section 3). No other hues.
8. Minimal means minimal: show only necessary information. No filler copy, no feature grids, no "why attend" blocks.
9. Every animation needs a reason, a reduced-motion branch, and a performance budget.

## Scrapped decisions (do NOT reintroduce)
- Photos inside the About section / a shared `DustImage` component (scrapped: looked repetitive).
- A pinned, scroll-hijacking horizontal Team section (replaced by an optional overlay).
- A shortened "repeat visit" loader; a loader whose length depends on cache or load speed.
- Re-doing the hero-figure dust animation on the Merch page.
- RGB-split glitch text.

## Performance rules
- ONE master loop: gsap.ticker drives Lenis and the WebGL Experience. No extra requestAnimationFrame loops.
- No `mix-blend-mode` on the cursor over the canvas. The cursor centre is never smoothed.
- No layout reads (getBoundingClientRect, offsetTop) in scroll/pointer/tick handlers. Cache rects on resize/refresh.
- No React state updates per frame or per scroll event. Write to refs / style.transform.
- Measure only with the production build (`next build && next start`), never `next dev`.
- Respect the adaptive quality tiers (HIGH / MID / LOW) and `?perf`.

## Process rules
- Work one task at a time. Change only what was asked. Do not refactor unrelated code.
- Before changing visuals, capture "before" screenshots (1440x900 and 390x844). After the change, capture "after" and compare.
- WebGL in headless Chromium needs: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist. Software GL timings are not representative. Use `?perf` on a real GPU for final numbers.
- Every task ends with: acceptance checks ticked with evidence (file paths of captures or test output), and 3-5 lines added to /docs/DESIGN.md.
- If a required asset or fact is missing, STOP and ask. Do not substitute or fabricate.
- Commit per task with a clear message.
```

---

# PART B: FULL CONTEXT

## 1. Project facts

| Item | Value |
|---|---|
| Organisation | TEDxCUSAT, an independently organised TEDx event at Cochin University of Science and Technology (CUSAT), Kochi, India |
| Current edition | **ANOMALY** (theme) |
| Event date, year, venue, ticket URL, ticket status | **Not confirmed. All `TODO`.** An early demo showed "October 24, 2026", which has already passed. Do NOT reuse it. Ask the owner. |
| Contact | `outreach@tedxcusat.in`, plus Instagram and LinkedIn (take the exact URLs from the previous site's footer) |
| Previous site | https://tedxcusat.in/ (the owner's own site; used as the source of truth for the **site structure and real data only, never for its effects**) |
| Past editions (from the previous site) | 2019 Un-Quintessential · 2021 Pause. Reset. Restart. · 2022 Transcendence: Beyond All Bounds · 2023 Divergence: Reframing Radicals · 2024 Kaleidoscope: Alchemy of Voices · 2026 Genesis: From Concept to Impact (held 31 Jan 2026) |
| Only edition description known | 2019: "The first TEDxCUSAT explored the expectations around perfection." |
| About copy (real, approved) | "TEDxCUSAT is an independently organized TEDx event at Cochin University of Science and Technology. With ANOMALY, we're exploring what becomes visible when familiar patterns break." |

**Open conflict to resolve with the owner:** Genesis took place in **January 2026**, so it is a **past** edition. ANOMALY must not be labelled "2026" anywhere until the owner confirms its year. In Journey, the final frame is `ANOMALY` with year `TBA`. Years with no edition are "dead frames" (currently 2020 and 2025; confirm that no edition happened in those years).

**TEDx brand rules.** TEDx events operate under licence from TED and must follow the TEDx branding guidelines. The TEDxCUSAT logo may only ever appear **unaltered at rest** (it can assemble from dust but the final state must be the exact logo). The footer must carry the **exact** TED licence wording used on the previous site or given in the organiser guide. Never paraphrase it. If unsure, ask the owner to check the TEDx organiser guide.

---

## 2. Story and concept

### The Observer Effect
> The site is a perfectly ordered system, and an anomaly keeps breaking it. The anomaly is visible wherever you are **not** looking. Where the cursor is, the pattern resolves and is clean.

| Where | The rule in action |
|---|---|
| Hero | The figure is smeared and dusty. A soft area around the cursor resolves it to sharp detail. Letters of ANOMALY far from the cursor occasionally slice sideways. The cursor is also a "second observer" for the background field. |
| About | A lattice of "+" marks is perfectly aligned near the cursor and drifts at the periphery. One red cross is permanently wrong (hidden easter egg). |
| Journey | A timeline-editor with missing years ("dead frames"). Images smear with scroll speed and resolve at rest. |
| Speakers | Names are redacted until announced. The cursor decrypts one at a time. |
| Team | Portraits are pixelated. The cursor is a resolution lens. |
| Tickets | The anomaly gets "locked on" and resolved: pass fields resolve near the cursor. |
| Footer | The pattern is restored. One cross is still wrong. |

**Visual material:** one thing only: **dust**. Dust is the loader, the transitions, the cursor trail and the button hover states.

### Story arc (HUD section names)
| Act | Section | HUD label | Feeling |
|---|---|---|---|
| 0 | Loader | CALIBRATING | A system boots. Dust becomes the logo, then a face. |
| 1 | Hero | SUBJECT 00 | The anomaly appears. |
| 2 | About | BASELINE | This is normal, and this is what normal looks like when it breaks. |
| 3 | Journey | ARCHIVE | Past signals and the gaps between them. |
| 4 | Speakers | SUBJECTS | Who is coming (redacted until announced). |
| 5 | Team | OBSERVERS | The people who make it. |
| 6 | Tickets (gateway on home) | RESOLVE | Everything resolves into one action. |
| 7 | Footer | RESTORED | The pattern is back, with one cell still wrong. |

Separate routes: `/merch` (label `SPECIMENS`) and `/tickets` (label `RESOLVE`). Verify the final HUD numbering in code and keep it consistent when sections are added or removed.

---

## 3. Design system

### 3.1 Colour (fixed)
```
--bg        #0E0D0F    near-black page background
--bg-2      #151317    flat surfaces (tiles, pass, product plates)
--ink       #EDECE7    off-white text and dust
--muted     #8C8A86
--hair      rgba(237,236,231,.12)   hairlines and frames
--red       #E02D2D    the single signal red (match the TEDx logo red)
--red-deep  #4A0A0D    glows, shadows of the duotone
--red-hot   #FF6A5C    shader highlights only
```
No other hues. No gradients except the hero shader ramp and soft red glows (max ~25-35% opacity). The Tickets button and active-nav square use the red.

### 3.2 Typography (do not change the chosen fonts)
- **Display:** a very wide, heavy extended grotesk (used for ANOMALY, section titles and the About statement). Its width axis may be nudged +/-6% by scroll velocity.
- **Body:** a quiet grotesk (used for links such as "Explore speakers").
- **Mono:** for HUD, nav labels, eyebrows, buttons, indices, captions. Uppercase, tracking ~.12em, 11-12px.
- The exact families are recorded in `/docs/DESIGN.md` (type lab decision). **Read them there and reuse. Do not add a font family.** Max 2 families + 1 mono.
- Sizes use `clamp()`. The hero word goes up to ~18vw.

### 3.3 Layout and frame
12 columns, 48px gutters on desktop, 20px on mobile. A 1px hairline frame wraps the hero. Section labels are mono, top-left (e.g. `03 / ARCHIVE`). Hero instruments: corner registration marks, ruler ticks along the top and right edges (8% opacity), a vertical mono label `SUBJECT 00 / UNRESOLVED` on the right edge.

### 3.4 Navigation
Fixed header: TEDxCUSAT logo left (never animated, never altered). Mono links with indices: `01 ABOUT`, `02 SPEAKERS`, `03 JOURNEY`, `04 TEAM`, `05 MERCH` (route `/merch`; this was `STORE` in the first build), then the `TICKETS` red button (route `/tickets`). Hover = the label scrambles for 6 frames then settles. The active page/section is marked by a 4px red square. The header hides on scroll down and shows on scroll up (stepped slide).

### 3.5 HUD (persistent, tiny)
- Bottom-left: `NN / SECTION NAME`, with the name scrambling on change.
- Bottom-right: `FRAME 0420`, a scroll-derived counter updated at ~12 fps in steps of 2.
- Right edge: a thin vertical red tick showing scroll progress, moving in steps.
- Hidden on mobile except the section label. **Never allow it to overlap content** (known past bug: the About facts row collided with the HUD; hide or relocate the HUD where needed, e.g. over the footer).

### 3.6 Cursor (desktop, fine pointer only)
- 9px crosshair "+", solid #EDECE7 with a 1px dark outline (**no blend mode**).
- **The centre is positioned directly from the latest pointer event with zero smoothing** (a lagging cursor was a bug that was fixed). Only the lock-on size/position easing is allowed.
- Over links/buttons: four corner brackets that **lock on** to the element bounds. Over media: brackets plus a mono label (`RESOLVE`, `VIEW`, `DRAG`).
- Dust trail: tiny pooled particles (max ~24-40), 600ms fade, cheap structure, no allocations per move.
- The smoothed pointer (the `observer` store: x, y, u, v, vx, vy; lerp ~0.18) is separate and only feeds shaders and effects.

### 3.7 Buttons and links
- **Primary (Tickets, Reserve):** sharp corners, mono uppercase label, red fill. **Hover = "erode":** the fill dissolves in 12px square cells radiating from where the cursor entered, leaving a hairline red outline and a red label. It reforms on leave. Magnetic pull up to 10px. Press = 80ms frame hold plus a `dust:burst`. Focus-visible = corner brackets.
- **Text links:** the underline is 8 dashed segments that slice-shift +/-2px for ~120ms on hover, then lock into a line. The arrow moves in `steps(3)`.
- **Large bars** (Tickets): the same erode, with cells at 24px and dust lining the border.

### 3.8 Text effects
- **Section titles:** slice reveal: four horizontal bands slide in from alternating sides and snap together.
- **Paragraphs:** scroll-scrubbed word opacity (20% to 100%). Never fade whole blocks.
- **Mono labels:** decrypt (scramble that always settles).
- **WrongLetter:** at most one headline per viewport shows one glyph swapped or baseline-shifted 6% for ~300ms, once.
- **ANOMALY (hero) material:** rendered in the WebGL canvas as a textured plane below the figure plane. It has film grain, dust-bitten edges (clean near the cursor and crumbly far away), lower-third scanline erosion, small shed particles falling from the bottom edges and the letter slice shift. The real DOM `<h1>` stays for accessibility and SEO (transparent). **The owner approved this look. Do not change it.**

### 3.9 Motion tokens
Easing: `expo.out` for reveals and `cubic-bezier(.76,0,.24,1)` for transitions. **No bounce or elastic.** Stepped motion uses `steps(n)` or a stepped clock. Durations 0.5-1.2s. Every effect has a `prefers-reduced-motion` equivalent (instant or short fade, no particles, a static shader frame).

---

## 4. Architecture

**Stack:** Next.js (App Router) + TypeScript; GSAP (ScrollTrigger, SplitText); Lenis; Three.js (vanilla); Playwright for verification. Pinned versions.

**Expected file map (confirm in the repo; names come from the build prompts):**
```
/src/gl/Experience.ts          one fixed full-screen transparent canvas in the ROOT layout; one renderer; one loop; DPR cap 2 (1.5 mobile); pauses when hidden
/src/gl/HeroShader.ts (+glsl)  PROTECTED. The ported reference-repo shader. See Section 5
/src/gl/DustDirector.ts        stateless GPU particles (aFrom/aTo/aDelay/aSeed/aTint), targets: logo, figure, lattice, ruler, scatter, footerLattice, point, plate, wordmark
/src/gl/targets/               target generators (from SVG, from image, lattice, ruler...)
/src/gl/AttentionField.ts      hero background element (instanced hairline marks pointing at the figure)
/src/lib/observer.ts           smoothed pointer store
/src/content/content.ts        ALL copy/data, strictly typed, with `source` fields; tba() helper
/src/components/               Loader, Cursor, HUD, Nav, PrimaryButton, TextLink, NavLink, SliceReveal, WordScrub, Decrypt, WrongLetter, TransitionProvider/TransitionLink ...
/public/hero/subject.png       the transparent hero cutout
/public/archive, /team, /merch real images (AVIF/WebP at 640/1280/2000)
/docs/ PLAN.md, DESIGN.md, HANDOVER.md, DATA-REPORT.md, critiques/, perf/
```

**Layering inside the canvas (back to front):** background (grain + vignette, red glow, sparse ambient dust, Attention Field) -> ANOMALY text plane -> hero figure plane -> DustDirector particles. The DOM sits around it. The figure must sit **in front of** the last letters of ANOMALY. The canvas has `pointer-events: none`.

**One master loop:** `gsap.ticker` drives Lenis (`lenis.raf`) and the Experience render. `lagSmoothing(0)`. No `scroll-behavior: smooth` in CSS (it fights Lenis). Pins use `anticipatePin` and `fastScrollEnd`, and `ScrollTrigger.refresh()` is called once after fonts and critical images are ready (images carry explicit aspect-ratio).

**Quality tiers:** HIGH / MID / LOW, with automatic step-down when p95 frame time > 20ms for 2s (never steps back up in a session).

**Debug / review query strings (dev-only unless noted; make sure none ship in production):**
`?perf` (frame-time overlay, key P) · `?debug=hero` (hero plane alone, with uniform panel) · `?bg=field|calm|off` · `?loader=full|slow|hold` (key L for the beat overlay) · `?quality=high|mid|low` · `?status=soon|open|soldout` (ticket states) · `?speakers=mock` (dev fixture only).

**Scripts:** `dev`, `build`, `verify`, `verify:shader`, `shots`, `frames`, `scripts/perf-scroll.ts`.

---

## 5. The hero shader: PROTECTED ASSET

- It was **ported from a reference repo** and is the visual identity of the site: a deep-red duotone figure with vertical pixel-sort-like smear, a grainy white dust halo around the silhouette, a cursor "resolve" interaction, and an occasional slice shift. **No RGB split.**
- **Never** rewrite it from scratch, simplify it, or swap libraries. Golden reference frames live in `/docs/critiques/P2/golden/`. Any edit must keep the default output within the recorded pixel-diff tolerance of those frames.
- Allowed additive hooks (log each in DESIGN.md): `uReveal` (alpha multiplier using the shader's own speckle noise), `uDissolve` (scroll-driven erosion into speckles), `uRevealMode` + `uArrivalMap` (arrival-locked reveal used by the loader).
- Reusable GLSL (smear, edge speckle, dither) may be **extracted into shared chunks** only if the hero's output stays identical.
- Performance work on it is limited to: render to its own bounding box, cap render scale, stop rendering when off-screen. The look at the HIGH tier must not change.
- The hero plane position: right ~55% of the hero frame on desktop, centred on mobile, anchored to the bottom of the frame, preserving the reference's aspect logic.

---

## 6. Loader (act 0)

**Total ~6.4s (+/-0.2s), fixed, identical on first visit, reload, hard reload, warm and cold cache, throttled CPU.** There is **no** repeat-visit shortcut and no dependence on asset speed. Asset readiness may only delay the *start*.

| Time | Beat |
|---|---|
| 0.0-0.6 | Black. Mono `CALIBRATING` bottom-left, counter bottom-right. |
| 0.6-3.0 | Ambient dust drifts then gathers into the TEDxCUSAT logo (centre-out delay, easeInOutCubic). |
| 3.0-4.2 | Hold on the logo (unaltered). One 100ms slice shift at ~3.5s. Counter reaches 100 at 3.0. |
| 4.2-6.2 | **One continuous flight** from logo to figure (see below). |
| 6.2-6.4 | Settle, hand off to the page. Nav drops in, ANOMALY slice-reveals. |

**The logo-to-figure flow must be ONE natural motion, not two steps.** The particles' target positions are sampled from a render of the real hero shader (luminance-weighted), the particles carry the figure's colours (off-white turning red/smeared in flight), and the arrival order is a smooth spatial wave. A per-pixel arrival map locks the shader's reveal to where the dust lands. There must never be a moment where a flat white silhouette waits for the shader to appear.

**No flash of the page before hand-off.** The loader overlay and `html[data-loading]` are in the server-rendered HTML, with a blocking inline script and critical CSS that hide `main`, header, HUD and reveal targets until the hand-off frame. Fonts are part of the readiness gate. Handle bfcache restore (`pageshow` persisted). Skip button appears at 1.5s and fast-forwards smoothly (never an instant cut). Reduced motion: a 1.2s fade, no particles. Scroll is locked until hand-off and then released exactly once.

The loader plays only on a **document load of `/`**. Client-side navigation back to home does not replay it. Other routes use their own short fixed-length intro (Section 7).

---

## 7. Pages, sections and transitions

### Home `/` (order: Hero > About > Journey > Speakers > Team > Tickets gateway > Footer)

**Hero (SUBJECT 00).** Layout approved. Contents only: the mono eyebrow `THEME: ANOMALY • DATE TBA • KOCHI` (use the venue only if confirmed), the huge ANOMALY word, the figure, one text link `Explore speakers`. No other buttons. Background (approved direction: grain + vignette, a deep red glow behind the head, sparse ambient dust, quiet frame instruments) plus the **Attention Field** (specified below).

- **Attention Field (background element).** About 5,000 hairline marks (HIGH tier 96x54, MID 64x36, LOW 40x22), one instanced draw call. Every mark points at the figure's head ("everything is observing the subject"). The cursor is a second observer: nearby marks turn toward it and brighten. Disorder grows away from the head and cursor and uses a **stepped clock (8 fps)**, never smooth noise. The marks are dim (max luminance <= 15% of the figure's brightest areas), fade to nothing in a **clear zone around the head**, and pick up faint red near the figure. Rare **seam** every 9-14s: a vertical band flips 90 degrees and sweeps across the frame in 12 steps, with a 1px red edge and a mono label `DEVIATION DETECTED` (no invented numbers), obeying the anomaly scheduler. It powers on outward from the head in stepped rings right after hand-off. On scroll it straightens into crosses and aligns with the About lattice grid (the grid dimensions are integer multiples of 32x18). Draw order: glow < field < text plane < figure plane. The figure and ANOMALY pixels must be identical with the field on or off.
- Status (Section 11): the prompt was issued. Verify whether it was implemented.

**About (BASELINE).** Keep: the scroll-scrubbed statement (large display type), the lattice of "+" marks (dust particles from the persistent layer, the same dust as the hero), the cursor-reactive drift, the hidden red offset cross (hover shows `ANOMALY FOUND` once) and a facts row of three **real** mono facts (`INDEPENDENT TEDx EVENT`, `COCHIN UNIVERSITY OF SCIENCE AND TECHNOLOGY`, `KOCHI, INDIA`) placed in the left column under the statement (**not** in the HUD band). **No photos.** The photo version was scrapped. If About ever needs more, propose something that is *not* an image gallery.

**Journey (ARCHIVE).** A pinned timeline-editor: a ruler with year ticks, a red playhead and a timecode that steps. A horizontal strip of frames, one per year; frames with an edition show a mono year, edition name, theme line and real photos in hard-edged rectangles (no tilt, no radius, no shadow). **Dead frames** (years with no edition) show Bayer-dithered noise with a `-` and cause a 300ms stutter as the playhead passes; never explain the gap. Images smear vertically in proportion to scroll velocity and resolve at rest. The last frame is `ANOMALY` (year TBA), unresolved noise. Click a frame -> a contact-sheet overlay (images resolve from pixelated to sharp as they enter view; Esc closes; focus trapped). Mobile: no pin, a vertical list. A subtle red-offset tick is one of the hidden anomalies.

**Speakers (SUBJECTS).** Index rows (`SUBJ-01`, name in display font, role/org in mono). **Redacted state (the current state):** names are solid redaction bars; hovering scrambles a bar for 600ms then settles. One mono line (`LINEUP LOCKED. ANNOUNCING SOON.` or the owner's wording). No fake people. **Announced state:** a floating preview that follows the cursor with inertia and dissolves in from a 1-bit dither; click opens a full-screen subject view (portrait, name, talk title, <= 2 line bio, next, Esc). Past-edition speakers live under editions and appear only in the Journey contact-sheet overlay.

**Team (OBSERVERS), redesigned: optional viewing.**
- A **one-screen section in normal flow. No pin and no scroll hijack.** Height 100-120svh. A visitor who doesn't care scrolls past in one screen.
- Left: label, the member count in display type, `VIEW THE TEAM ->` (primary button, erode hover), a mono hint `HOVER TO RESOLVE` (touch: `TAP TO RESOLVE`). Right: a dense **wall** of every member as a pixelated, grayscale contact sheet (one canvas, the existing lens shader). The pixel size breathes between 24 and 32 at rest; near the cursor tiles resolve to 1 and show name and role (decrypt). The entry resolves from pixel size 64 as the section crosses the viewport centre. Tiles are real buttons for accessibility.
- Clicking `VIEW THE TEAM` or a tile opens a **full-screen overlay "THE PATH"**: a thin horizontal path line with a node per member (alternating above/below, drawn progressively with a red head), the lens focusing the member at the centre of the screen, a counter `07 / 24`, a clickable mini-map, group ticks if roles exist. Navigation by wheel, drag with inertia, arrow keys, Home/End, Prev/Next and mini-map. It **never moves the page**: it locks scroll while open (`lenis.stop()`), traps focus, closes with Esc/Back, **restores the exact scroll position**, disposes its canvas on close. Deep links: `#team`, `#team-<slug>`. The open/close animation is a 12px-cell clip-path wipe from the click point plus a dust burst.
- If there are 8 or fewer members, skip the overlay and show them inline.
- Mobile: a 3-column tap-to-resolve wall; the overlay is a full-screen scroll-snap rail.

**Tickets (RESOLVE), gateway on home.** The dust figure gathers (the climax look) and a large full-width bar (25vh, label ~8vw) sits across the lower third. The bar links to `/tickets` through the lock-on transition. Event date/venue appear as mono lines via `tba()`. No duplicated details.

**Footer (RESTORED).** Restructure to the information architecture of the previous site's footer (inspect it; copy real links and the licence wording exactly), keeping the approved elements: a large TEDxCUSAT wordmark that assembles from dust and rests as the exact logo; columns `NAVIGATE`, `CONTACT`, `FOLLOW`, `VENUE`; one slim tickets echo bar (erode hover, status-aware; hidden on `/tickets`); the lattice band with the red offset cross; a mono row with live Kochi time (Asia/Kolkata), `BACK TO TOP ^` (dust sweeps up, 1.6s custom ease) and the TED licence line. The HUD must not overlap the footer.

### `/merch` (own page, accessible from the nav)
No hero figure and **no dust-figure animation** here. Background: calm layers only (grain, vignette, ~200 sparse dust points). Title `MERCH` with the slice reveal. Real products from the previous store data in an editorial two-column grid (flat #151317 plates, mono index `01 / 06`, name, price). Hover swaps to the alternate image with a 5-band slice shift (cursor label `VIEW`); click opens a product detail overlay; `BUY` links out to the original store/link (or `ENQUIRE` mailto); out of stock shows `UNAVAILABLE` with a redaction strike on the price. The `MERCH LIVE` corner chip (mono with brackets) lives on home only and links here.

### `/tickets` (own page; presentation only: **no booking or payment system**)
- Left: label `01 / RESOLVE`, huge `TICKETS` (slice reveal), mono DATE / TIME / VENUE via `tba()`, a `QUESTIONS:` mailto link.
- Right: **The Pass**, a large ID-badge card (portrait 5:7, sharp corners, flat #151317, 1px hairline, no shadows/gradients/glass): the TEDxCUSAT logo (unaltered) + `ANOMALY`, a duotone still crop of the hero subject drawn on a small **2D canvas** (stepped 8-level resolution resolve on entry, not the dust figure animation), mono fields `NAME ████ / ACCESS ████ / DATE / VENUE` that scramble and resolve to neutral labels near the cursor (tap on touch), a decorative barcode (aria-hidden) and a redacted serial. One slow scanline sweep every ~10s as the only ambient motion.
- Ticket tiers appear **only** if `event.tickets[]` has real data; selecting one updates ACCESS live. Never invent tiers, prices or perks.
- Full-width CTA bar (erode hover), status-aware: `soon` -> `BOOKING DETAILS SOON` + `NOTIFY ME` mailto; `open` -> `RESERVE YOUR SEAT ->` opens `event.ticketUrl` in a new tab (dust burst, the pass "validates" with a `VALID` stamp first; if the URL is TODO, behave as `soon`); `soldout` -> disabled `SOLD OUT`.
- Background: calm layers plus a faint red glow behind the pass; optionally the Attention Field aimed at the pass (opacity 0.07, no seam).
- Every ticket CTA across the site (nav button, home bar, footer bar, Journey final frame) goes to `/tickets` through the transition below. The `/tickets` route needs metadata, and the `MERCH LIVE` chip is hidden there.

### Page transitions (root-layout persistent canvas + a TransitionProvider)
- **Default (home <-> /merch):** a dust cover from the click point (content hidden by dust density within ~600ms), router.push, a reveal where the dust disperses from the centre (~700ms). Scroll resets to top, Lenis stops and restarts cleanly, the old ScrollTriggers are killed and the old canvases disposed.
- **Lock-on (anything -> /tickets), ~1.5s, time-based:** 0-500ms the page collapses to the click point in stepped clip-path steps while dust implodes to that point; 500-700ms black with only corner brackets locked around the point and a mono `LOCKING` label (one 100ms slice shift of the brackets at ~600ms); the route changes here with the new content hidden; 700-1300ms the brackets expand in stepped keyframes to the page's hairline frame and a `RESOLVED` label shows for 300ms as the content resolves; then scroll unlocks. Leaving `/tickets` plays the reverse. This reuses the cursor's lock-on bracket language.
- **Back/forward:** a 300ms short version. **Reduced motion:** a 200ms cross-dissolve. A second click during a transition is ignored.
- **Direct load of a non-home route:** a fixed 1.6s route intro from a black first paint (same hide-until-ready mechanism as the home loader, no flash). The 6.4s dust loader is home-only.

### Hidden anomalies hunt (REMOVED, see DESIGN.md)
Three red offset crosses (About lattice, a Journey ruler tick, the footer lattice). Finding one shows `ANOMALY FOUND` once; a HUD counter `ANOMALIES n/3` appears after the first find; the state is persisted in localStorage (try/catch). Finding all three shows `ALL ANOMALIES FOUND` and lets the hero resolve cleanly for 3s on the next hero view. No prize text and nothing invented. Crosses must be keyboard-focusable.

### Optional beats (only with real data)
- **Venue and date interlude** between Team and Tickets: huge mono date numerals and the venue, rendered **only when the date is confirmed**, and a stepped countdown. If TBA, the section does not render and the numbering must adapt.

---

## 8. Content and data rules

- All copy lives in `/src/content/content.ts`. Every record has a `source` URL. Preserve spelling and capitalisation exactly.
- `tba(value)` converts any value starting with `TODO` into a muted mono `TBA`. **A raw `TODO` must never appear in the built output** (grep for it in CI).
- Real data from the previous site: editions, past photos, past speakers (under editions), team, merch, contact, social links and the footer structure. See `/docs/DATA-REPORT.md` for counts and anything skipped or ambiguous. The ANOMALY edition's date, venue, year, speakers, ticket URL, tiers and status are `TODO` until the owner supplies them.
- Images: copied locally to `/public/...` (never hot-linked), converted to AVIF/WebP at 640/1280/2000px with a 24px blur placeholder and a dominant colour. Keep the original colour (effects are applied in shaders). Alt text only from visible captions, else `TEDxCUSAT <year>, <edition name>, photo <n>`. Never write descriptive alt text claiming who is in a photo unless the old site says so.
- Never write bios, captions, talk titles, quotes, stats or perks. Ask the owner.

---

## 9. Performance and accessibility

**Budgets:** initial JS < 250 KB gz before the lazy WebGL chunk; LCP < 2.5s on 4G (the loader counts); p95 frame time < 16.7ms on a mid-range laptop GPU; frames > 20ms during a full scroll < 3%; zero long tasks > 50ms during scroll after load; zero stuck scroll points; cursor lag <= 1 frame; no leaks after 5 round-trip navigations (ScrollTrigger count, canvases and `renderer.info.memory` back to baseline; exactly one Lenis instance).

**Known causes of past jank (do not reintroduce):** multiple RAF loops, CSS `scroll-behavior: smooth`, `mix-blend-mode: difference` on the cursor over the canvas, layout reads in handlers, React state per frame, the full-resolution hero shader at DPR 2 rendered even when off-screen, per-frame DOM text scrambles, ScrollTrigger refresh storms from images without aspect-ratio, `lenis.stop()` left on after the loader, measuring in `next dev`.

**Accessibility:** loader skippable; real DOM text under every canvas (hero `<h1>`, tiles as buttons); visible focus (corner brackets); WCAG AA contrast for text; `aria-hidden` on decorative canvases; overlays are `role="dialog" aria-modal`, trap focus, close on Esc and return focus; every effect has a reduced-motion branch; the hunt crosses are focusable with labels.

---

## 10. Decision log

| Decision | Why | Status |
|---|---|---|
| Concept = Observer Effect, material = dust | One rule connects all sections, so it feels designed rather than decorated | Firm |
| No RGB-split glitch; allowed vocabulary only | The owner called RGB split "too bad" | Firm |
| No last-year effects | The owner explicitly rejected imitating the old site | Firm |
| Hero shader reused from the reference repo | It already exists and is the identity of the site | Firm |
| Hero layout, slight glitch, and ANOMALY text texture | Approved by the owner | Firm, do not change |
| Hero background: grain + glow + sparse dust was "too minimal" | The owner wanted a more attractive element that does not steal the spotlight | Replaced by the Attention Field (planned/prompt issued) |
| About: lattice + hidden red cross liked | Owner feedback | Keep |
| About with event photos and shared `DustImage` | The output was poor and felt repetitive | **Scrapped** |
| Team as a pinned horizontal scroll | Forces everyone to scroll through all members | **Replaced** by the optional wall + overlay |
| Merch inside home | Merch is secondary | **Moved** to `/merch` |
| Booking inside home | Booking needs its own focus | **Moved** to `/tickets` (page + transitions only) |
| Re-doing the figure dust animation on Merch | No point | Removed |
| Footer: restructure like the old site, keep the current animations/elements | Owner feedback | Planned/verify |
| Loader: same duration always; one continuous logo-to-figure flow; no flash of the hero | Owner feedback after the first fix attempt | Fix prompt issued; verify |
| Cursor lag and scroll stutter | Owner feedback | Performance prompt issued; verify |
| Real last-year data instead of mock content | So the site feels finished | Data prompt issued; verify |

---

## 11. Status: verify in the repo

Statuses reflect what the **owner reported** and what **prompts were issued**. The author did not see the repo. Treat "issued" as "may or may not be done".

| Area | Last known state |
|---|---|
| Foundations (tokens, fonts, Lenis/GSAP, observer, cursor, HUD, buttons, text utilities) | Built (visible in screenshots). Cursor lag + scroll stutter fix prompt issued. |
| Hero + ANOMALY text material + background layers | Built and approved (the owner liked the text texture). Background judged "too minimal". |
| Attention Field | Prompt issued. Unknown. |
| Loader | Built; timing fixed partially; owner reported (1) reload faster than first load, (2) two-step silhouette-then-shader, (3) a flash of the hero on load. Fix prompt issued. Unknown. |
| About | Built (statement + lattice + red cross). The facts row collided with the HUD (fix pending). The photo version was scrapped. |
| Journey | Built per spec at some level (not reviewed by the author). |
| Speakers | Redacted state per spec (not reviewed by the author). |
| Team | Pinned-path version replaced; the one-screen wall + overlay prompt issued. Unknown. |
| `/merch` page + dust page transitions | Prompt issued. Unknown. (An early in-page Store section existed and showed the figure dust behind it. That is to be removed.) |
| `/tickets` page + lock-on transition | Prompt issued. Unknown. |
| Footer restructure | Prompt issued. Unknown. |
| Story additions (anomalies hunt, venue interlude) | Prompt issued. Unknown. |
| Real data population | Prompt issued. Unknown. |
| Final QA pass | Not done. |

**Known issues to check first**
1. A Next.js dev overlay showed "2 Issues" (likely a hydration warning from `data-loading` on `<html>`; fix with `suppressHydrationWarning` on that element only).
2. The hero eyebrow showed raw `TODO:` text earlier (now `DATE TBA`; confirm there are no other raw TODOs: grep the build).
3. HUD collisions (About facts, footer).
4. The ANOMALY year/date conflict with Genesis 2026 (Section 1).
5. The HUD label scramble can leave stray glyphs (e.g. "x EVENT"); check.
6. Anything still referencing `DustImage` (scrapped).

---

## 12. Verification playbook (how to prove a change is safe)

1. **Before/after captures** at 1440x900 and 390x844 for the affected area (add 1920 only for layout-level work). Compare visually and by pixel diff where the output is meant to be unchanged (hero, ANOMALY text).
2. **Hero protection:** run `npm run verify:shader`: not blank; red dominance; animated; the pointer changes the image around the cursor; hooks work at their extremes; the default output matches the golden frames.
3. **Loader:** run the screencast flash test (every painted frame from commit; no page content before hand-off) in cold, warm, reload, hard reload, CPU 4x and Slow 4G; the duration table within +/-150 ms; frames every 100 ms from 4.0 to 6.6s to prove no flat-silhouette plateau (coverage > 80% with redness < 15% for > 300ms is a failure).
4. **Performance:** `scripts/perf-scroll.ts` against the production build (scroll up and down at normal and 3x speed; report stuck points, long tasks, frames > 20ms). Final numbers come from `?perf` on a real GPU.
5. **Navigation leaks:** 5 round trips between routes. ScrollTrigger count, canvases and GPU memory return to baseline.
6. **Content:** grep the built output for `TODO`; confirm every record has a `source`.
7. **Accessibility:** a keyboard-only walk, a reduced-motion walk, focus return from overlays.

---

## 13. Working with agentic tools

**Session hygiene (also saves credits)**
- One task per session. Start a fresh session for each. Long sessions get expensive and drift.
- Keep AGENTS.md short and stable (it caches better). Put detail here.
- Capture only what the change affects. One self-critique round unless a check fails.
- **Model/effort guidance (unverified for your plan; check Settings -> Usage):** the Astra tier costs roughly 4x the Sol tier per token. Start with Sol at Medium for most work. Use Astra at Low/Medium only for genuinely hard steps (shader/particle colour matching, hard performance bugs) and only after a lower setting has failed twice. Use the cheapest tier (Terra/Luna) for mechanical work (data entry, copy wiring, simple layout). Avoid Fast mode. Higher effort does not fix missing information or access.

**Task prompt template**
```
TASK: <one sentence>
READ FIRST: AGENTS.md, /docs/HANDOVER.md (sections N, M), /docs/DESIGN.md
SCOPE: <files/areas allowed>   OUT OF SCOPE: <what must not change>
SPEC: <behaviour in concrete terms: timings, sizes, states, mobile, reduced motion>
VERIFY: <captures, tests, numbers to report>
ACCEPTANCE: <checkable outcomes>
FAILS IF: <specific ways this goes wrong, including violating a rule in Part A>
```
Always include a **FAILS IF** list. It is the strongest guard against generic, template-looking output.

**If an agent proposes something that is not in the spec**, it must (a) justify it with the Observer rule, (b) stay inside the glitch vocabulary, (c) be listed in DESIGN.md, and (d) be approved by the owner before it ships.

---

## 14. Owner's handover checklist (fill in before sending)

- Repo URL / branch / who has access: ____________________
- Where the **reference shader repo** lives (URL/folder and file paths): ____________________
- Deployment target and how to deploy: ____________________
- Hosting/domain/analytics accounts (names only; never paste secrets here): ____________________
- ANOMALY **date, year, time, venue, ticket URL and status**: ____________________
- Ticket tiers and prices (if any): ____________________
- Confirmed past-edition list (is anything missing in 2020 and 2025?): ____________________
- Speaker announcement plan and when the data arrives: ____________________
- Exact TED licence wording / TEDx brand guideline link: ____________________
- Assets handed over: hero cutout PNG, logo SVG, team photos, merch photos, any new event photos: ____________________
- Prompts to attach as `/docs/prompts/`: the build plan v2, iteration round 1 (A-J), and the later follow-up prompts (loader fix, Attention Field, Team redesign, `/tickets` page). Mark which ones were **actually run**.
- Items from Section 11 the owner knows are done / not done: ____________________
- Final approvers for design changes: ____________________

---

## Appendix: glossary

- **Observer rule:** clean near the cursor, corrupted elsewhere.
- **Slice shift:** horizontal bands of an element shift sideways for ~80-140ms then snap back.
- **Stepped motion:** movement quantised to discrete steps (frame-hold feel), never smooth noise.
- **Pixel-sort smear:** bright pixels dragged into vertical streaks (in the hero shader).
- **Dither:** ordered Bayer 1-bit rendering.
- **Redaction bar:** a solid bar replacing text.
- **Dead frame:** a timeline slot for a year with no edition (dithered noise).
- **Dust:** the GPU particle system (DustDirector) used for the loader, transitions, bursts and lattice marks.
- **Lattice:** the grid of "+" marks (dust) used in About and the footer.
- **Anomaly scheduler:** the single scheduler that ensures only one ambient anomaly runs at a time.
- **Lens:** the pixel-resolve shader on team portraits (pixel size depends on the distance from the cursor).
- **tba():** the helper that renders `TODO` data as `TBA`.
