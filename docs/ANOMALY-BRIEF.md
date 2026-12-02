# TEDxCUSAT ANOMALY Website Story and Codex Build Plan

Build the site around a visual rule visitors can feel immediately. Everything aligns to a precise grid until one part of an image or layout moves out of register. The opening dust assembles into a human figure. The first photograph breaks its frame. The speaker portraits bring that fragmented form into focus. The archive opens a gap in the grid to show what each edition looked like. At booking, the design returns to alignment.

Use the previous TEDxCUSAT site and screenshots to map destinations and links. The first screenshot supplies the hero prototype to audit. Treat Ravi Klaassens’s site as a reference for the material quality of the hero, and use a TEDxCUSAT-owned or approved original subject. The revised motion direction is geometric and photographic. Exclude RGB splits, scan lines, text scrambling, strobing, and the previous edition’s hands, rotating eye, gallery choreography, countdown treatment and floating merch chip. [Previous TEDxCUSAT site](https://tedxcusat.in/) · [Ravi Klaassens](https://www.raviklaassens.com/)

## What current portfolios suggest

These are patterns from a selected set of 2026 projects. Use what each example accomplishes to judge a proposed ANOMALY interaction.

| Reference | What the project does | How to apply the idea to ANOMALY |
| --- | --- | --- |
| Anna Kurilets, portfolio published in November 2026 | A draggable project table and a transition share the same lemon identity. Black and white ground the palette, with one accent. | Let the hero’s dust and physical displacement give the site its identity. Give TEDx red a role in navigation, selected states and booking. Keep the same reading order on touch and keyboard. [Creator’s Framer write-up](https://www.framer.com/community/gallery/anna-kurilets/) · [Live portfolio](https://annakurilets.com/) |
| Sort Office, Readymag’s 2026 shortlist | Image-led work sits in an asymmetrical grid with restrained typography. | Use asymmetry to establish hierarchy. One statement and one large photograph can carry About, with space around the image for the break to read. [Readymag shortlist](https://readymag.com/websites-of-the-year/) |
| Elena Saharova, *Kira Muratova’s Vers Libre*, Readymag’s 2026 shortlist | A clickable index lets readers begin with any chapter, and each chapter’s treatment follows its subject. | Give Journey a year and a theme visitors can select directly. Let the edition’s actual photograph and caption change the character of the archive. [Readymag shortlist](https://readymag.com/websites-of-the-year/) |
| Nikita Seleznev, Readymag’s 2026 shortlist | Overlapping photographs, objects and cutouts give the portfolio the character of an exhibition wall. | Use real stage material, hard crops and physical image edges as the source of texture. Keep one primary image per moment. [Live portfolio](https://nikita-seleznev.com/) · [Readymag shortlist](https://readymag.com/websites-of-the-year/) |
| Daniel Destefanis, 2026 portfolio refresh | A shader sits alongside a straightforward work and case-study structure. | Give the GPU effect to the opening, then let ordinary HTML and CSS carry the site’s content and interactions. Shader controls belong in the development lab. [Live portfolio](https://www.danield.design/) · [Designer’s update](https://www.linkedin.com/in/danielrd) |

## The visitor journey

The proposed homepage order is **Hero → About TEDxCUSAT → Speakers → Our Journey → event details and booking**. Keep Team and Store reachable through the navigation with their own destinations where the existing site supports them. Confirm the old routes and redirects during the audit. Keep Book Now near the hero once booking is open. The following descriptions are art direction for the team. Public copy should come from approved event material.

### Opening and hero

Start with the approved TEDxCUSAT mark on black. Fine dust separates from the mark and converges into an original head-and-shoulders figure, using the exact crop and anchor of the live hero. Give the particles a directional drift, then settle the silhouette’s edge before handing off to the lit portrait. Run this once on an eligible first visit. Aim for roughly 1.5 to 2 seconds, including the hold. Always make Skip available and render a usable static hero underneath. Direct section links, return visits, reduced-motion settings and a slow or unavailable renderer should go straight to the hero or requested section. If the static hero has already been shown, keep it in view.

Set **ANOMALY** as an oversized, left-aligned title. Place the off-centre figure to its right so the composition feels pulled across the page. Test one narrow slice in the wordmark that settles during the handoff, keeping the whole word readable. On small screens use the same directional composition with a controlled portrait crop and clear space for event details and booking. Keep the title, navigation and booking link as real HTML. Remove the demo’s sample lineup, tagline, audio, upload and shader controls from the public hero.

### About TEDxCUSAT

Give the approved one- or two-sentence introduction one side of the grid. On the other, use a single archival photograph that contains both the stage and the room around it. A slim vertical seam opens once as the photo enters view. The smaller piece shifts down a few pixels, briefly breaking the frame and drawing the eye from the introduction to the audience. It settles into a slightly offset print. Body copy stays readable throughout. On mobile the statement comes first, and the image starts in its final composition when reduced motion is enabled. Keep the wider set of archival photos in Journey.

### Speakers

Use a typographic lineup with each announced speaker’s name and role visible at rest. Begin with the first approved portrait beside the index. Selecting another speaker briefly exposes a narrow offset strip of their portrait as the full image replaces the previous one, like a print sliding into alignment. The face is intact at rest. In the same stable area, show the approved talk title and short bio when available. Use explicit selection with keyboard, click or tap. Hover may underline the name or provide the same focus cue. On mobile, the active speaker opens inline with the photo and text immediately below their name. Until the lineup is announced, use one team-approved status line, when supplied, in place of individual entries.

### Our Journey

Lay out verified editions as a chronological index of year and theme. Fine rules establish the grid. On desktop, selecting a year opens a rectangular gap in the rules beside the list. That space holds an approved edition poster or stage photo, its caption, and a link to a talk or album when available. A short wipe from the rule makes the archive feel as if a print has been uncovered. Keep the surrounding layout stable so visitors can move between years quickly. On mobile, each year opens beneath its label and the browser scroll stays in the visitor’s control. If an edition has several approved images, show them through a small figure gallery with explicit Previous and Next controls. Missing dates or editions are editorial questions for the team. Publish only confirmed entries.

### Team and Store

Make Team a calm credits page or section, with approved names ordered by role where the data supports grouping. Use portraits only when the team has a consistent set. A sharp divider that opens to reveal the selected group is enough motion if grouping needs a control. Use an ordinary Store link for an existing merch destination. If the team needs a new Store page, give approved product photography a clean layout with names, prices and real purchase links where available. Keep ticketing and merch independently usable.

### Booking and footer

Close on an aligned layout with the confirmed date, venue, and one clear Book Now action. Extend the recurring seam into a short rule beside the link to complete the visual rhythm. Keep the event and ticket information visible before any animation, including at deep links. Show confirmed contact and social details and the team’s approved TEDx identity and footer copy. The demo’s October 24, 2026 date is already past. Confirm the next edition’s date, venue, booking state and URL before using them in public copy or metadata.

## Typography and components to test

Start with **Archivo Expanded for the title and Instrument Sans for the rest**. Compare it with a one-family Instrument Sans system and Bricolage Grotesque for the title paired with Instrument Sans. Test the actual ANOMALY title at desktop and mobile sizes, the longest available real speaker name, and the event date, venue and booking label. Check glyph coverage for approved content and use tabular figures for aligned dates if supported. Load the winning webfonts with licenses recorded. [Archivo specimen](https://fonts.google.com/specimen/Archivo) · [Instrument Sans specimen](https://fonts.google.com/specimen/Instrument+Sans) · [Bricolage Grotesque specimen](https://fonts.google.com/specimen/Bricolage+Grotesque)

- Use near-black, warm off-white, and the team’s approved TEDx red. Give the primary ticket link a square-edged red treatment. Compare it with an underlined text link and a ruled block in the lab, with visible focus and a usable touch target in each version.
- Compare three actual speaker presentations in the page’s context. Try a ruled index beside a portrait, a full-width portrait with the name anchored at the edge, and a layout where the selected row expands. The index beside a portrait is the starting choice.
- Compare three ways to browse the archive. Try the chronological index and image slot, inline expanding year rows, and a flat contact sheet with captions. Treat the index as the desktop starting choice and inline rows as the mobile starting choice.
- Compare a seam, a static offset crop, and a clean photograph for About. Keep the native cursor. Reserve accent motion for the component the visitor is using, with generous quiet space between the hero, lineup, archive and booking.

## Instructions for the repository

Put the following in the project’s `AGENTS.md`, adapting paths to the existing repo. Keep the visual decisions in `docs/DESIGN.md` and keep unconfirmed content in internal notes or typed empty fields. An optional prompt at the end can turn the review process into a reusable project skill.

```md
# TEDxCUSAT ANOMALY

Keep the site minimal and editorial. Build a precise grid with a single deliberate break in a visual surface. Limit attention-grabbing motion to one element per viewport. Use real type, approved images and the approved TEDxCUSAT lockup. Use the previous edition for information architecture and route compatibility. Exclude its visual and motion treatments, RGB effects, flashing, text scrambling, placeholder speakers and decorative interface copy.

Use one typed content source for event facts, lineup, editions, team, merch and links. Render approved data only. Keep missing content and development fixtures out of public pages, metadata and structured data. Preserve event navigation, reading order and booking with JavaScript off or motion unavailable. Render speakers and past editions as readable HTML before enhancing the way visitors select them.

Use CSS and ordinary HTML for section effects where they meet the intended design. Reuse the existing hero stack if it is sound. Use GPU rendering for the opening where justified. Add GSAP, Lenis or new rendering libraries only to solve a demonstrated problem. Keep native scroll as the baseline.

For visual work, compare alternatives on the actual page. Capture desktop and mobile states and check keyboard, touch and reduced motion. Score each candidate for visual hierarchy, fit with ANOMALY, clarity of the action, responsive behavior and cost. Refine the winner after comparison and record why in docs/DESIGN.md. Keep experiments out of the production bundle.
```

## Paste-ready Codex prompts

Open Codex in the actual hero repository, add this plan to the workspace, and paste the prompts one phase at a time. Use Playwright or the available browser tooling for screenshots and interaction checks. Use ImageGen only if the team wants original concept art for the hero. Use supplied or approved photographs for actual speakers, team members and historical editions.

### 0. Audit and content structure

```text
Read this ANOMALY build plan and the repo instructions. Audit the current hero entry point, shader, dependencies, assets, image crop and baseline performance. Save one desktop and one mobile baseline screenshot. Check tedxcusat.in and the supplied screenshots for destinations, routes, anchors and external links. Keep that audit to information architecture. Create the typed content model in the project's existing convention and list launch inputs in docs/CONTENT.md. Preserve the running demo while you audit. Explain what you can reuse and what is a fixture. Base new dependencies and any migration on findings from the audit.
```

### 1. Design lab and static page

```text
Build a representative page in the repo with the ANOMALY hero, About, one speaker state, two Journey states and Book Now. Start with static layout and approved assets. Use clearly marked development-only fixtures or neutral shapes where assets are pending. Compare the proposed typography, CTA, portrait and archive variants in context. Capture matched screenshots at 1440 and 390 CSS pixels and include the competing default, focus and touch states. Score each variant 1–5 using AGENTS.md. Produce a contact sheet, refine the strongest combination once and capture the revision. Record the decision and the changed detail in docs/DESIGN.md. Advance the winning static page into the normal site entry point.
```

### 2. Hero and particle opening

```text
Build the responsive hero with one HTML ANOMALY heading, the approved subject and the existing shader where suitable. Verify the static image and layout before adding the opening. Use the approved SVG lockup and original portrait as point targets. Prototype fine, directional dust flowing from the mark into the hero figure, with roughly 1.5–2 seconds as the starting duration. Reuse the hero's crop and position function so the final particles and image align on resize. Keep the static hero visible independently of the effect's readiness. Make the animation skip on user action, direct section links, repeat visits, reduced motion, or a slow or failed renderer. Capture the mark, midway frame, last particle frame and first hero frame at desktop and mobile widths. Verify there is no jump, blocked input or trapped scroll. Compare an instrumented run with the static baseline and reduce the effect if it hurts the initial experience.
```

### 3. About TEDxCUSAT

```text
Build About from the approved short introduction and one archival stage or audience photograph. Use the winning composition from the lab. Prototype the one-time seam with a clipped duplicate of the same image and transform only the narrow piece. Keep one accessible figure with caption and alt text as appropriate. Use the final still image for reduced motion. Capture before, during and after the seam at desktop and mobile. Check the reading order without animation and reject any treatment that pulls attention away from the opening sentence.
```

### 4. Speakers

```text
Build the visible lineup and one portrait and detail area for the selected speaker. Use actual announced entries and stable URLs or anchors where the application supports them. When a new speaker is selected, briefly offset one narrow portrait strip and settle to an intact image. Keep the name and role visible throughout and keep focus on the active control. Implement touch and keyboard selection and the inline mobile state. Keep the portrait area reserved while images load and ensure rapid selection always shows the most recent selection. Verify zero, one and multiple speakers, missing talk titles, a long real name, slow images and reduced motion. Inspect the static frame first, then adjust the transition.
```

### 5. Our Journey

```text
Build the chronological year-and-theme index and the selected edition's image, caption and optional archive link. Desktop opens a gap in the grid for the edition artwork. Mobile expands the selected year inline. Use a small, accessible figure gallery only for editions with multiple approved photographs. Wire click, tap, keyboard and any supported deep links. Keep dates legible, preserve page scroll, and use an instant state change under reduced motion. Test rapid selection, an edition with no image, and one with several. Capture one pair of years at the same viewport to verify position and hierarchy. Use approved historical dates even where the old site's visible labels differ.
```

### 6. Team, Store and booking

```text
Complete the Team and Store destinations and the event booking and footer from approved information. Reuse applicable old URLs or redirects. Keep the ticket link directly usable from the hero and final event section once booking opens. For other booking states render only the approved information and status. Confirm the canonical event date, time zone, venue and target before enabling ticket metadata or links. Check headings and navigation, mobile link targets, empty content states, and real store, map and ticket URLs. Keep booking usable with effects disabled.
```

### 7. Visual critique and release checks

```text
Review the whole site at 1440, 1920 and 390 CSS pixels and check overflow at 320. Capture full-page views and the important before/during/after frames. Identify specific places where a reference's layout slipped through, a visual effect exceeds its purpose, or a name or action stops being legible. Fix the largest issues and attach matched before and after captures. Exercise direct section links, Back, native scroll, keyboard and touch, reduced motion, first and repeat visits, slow mobile loading and failed WebGL. Test Chromium, Firefox and WebKit and report whether a real iOS device was tested. Check accessible names, focus order, contrast and image descriptions. Report mobile lab timings alongside environment and throttling parameters, performance with and without the opening, and any unverified field metrics. Run the project's build and existing checks, and verify lab fixtures and unconfirmed event data are absent from the production output. Save remaining content and launch blockers in the QA report.
```

Use Core Web Vitals as measurement targets. The “good” field thresholds are LCP at or below 2.5 seconds, INP at or below 200 ms, and CLS at or below 0.10 at the 75th percentile. Lab measurements help diagnose issues before launch. [Web Vitals reference](https://web.dev/articles/vitals)

### Reusable critique prompt

```text
Use the last matched screenshots for [section] and the ANOMALY plan. Find the two changes that would most improve clarity or visual identity. For each one, name the element, the state where the problem appears and what the viewer should see or be able to do. Change the implementation, repeat the same screenshots and keyboard or touch checks, and keep the change only if the comparison is better. Update docs/DESIGN.md with the evidence and stop when the two issues are resolved or a missing asset prevents verification.
```

To reuse this workflow across builds, paste this additional prompt in the repository.

```text
Use $skill-creator to package the design-lab and critique workflow from this plan as a project skill named anomaly-design-review. Include the research steps, candidate comparison, screenshot states, scoring and refinement loop. Keep the approved art direction and current decisions in the repository brief and decision log so the skill can apply them without duplicating them. Provide a brief invocation example using the About section.
```
