# Design decision log

## Phase 0 · Direction supplied by the team

- **Composition.** The homepage moves from a figure emerging from dust to a broken photographic edge, an intact selected portrait, an opening in the archive grid, and an aligned booking section. Team and Store have independent destinations.
- **Interaction.** Keep the native cursor and native scrolling. Critical event information and actions live in HTML. The optional first-visit opening has a 1.5–2 second starting budget and an immediately available skip action.
- **Starting typography.** Compare Archivo Expanded with Instrument Sans, Instrument Sans alone, and Bricolage Grotesque with Instrument Sans in Phase 1. The font choice, hero crop, and specific seam treatment remain open until the comparison.
- **Imagery.** Use an approved original subject for the hero and verified photographic material for the archive, lineup, and credits. The prototype frames in the audit document existing behavior.

[Source brief](ANOMALY-BRIEF.md)

## Lab selections and refinements

### Phase 1 · Static homepage

- **Type and action.** Archivo Expanded carries the opening title. Instrument Sans handles navigation and reading. Keep the square red ticket action, with the hero as its mobile placement. The underlined and ruled candidates were quieter than the primary action needed.
- **Photo and archive.** Use the slightly shifted About seam and a ruled desktop index for Speakers and Journey. Start mobile details immediately below their own label. The full-width portrait constrained the name, and the contact sheet used too much width at phone sizes.
- **Refinement.** Pull the image farther right and trim the title width. Use one mobile booking action. The normal entry point now renders the static grid and approved fields with native HTML. Preserve the static anchor fallback as later phases add selection and motion.

[Scores and captures](lab/static-page.md)

### Phase 2 · Hero opening

- **Handoff.** Use a brief directional release and a slightly stronger settled edge. Let the final silhouette meet the independent static portrait at the shared CSS crop. The fixture comparison made the original edge’s low contrast apparent at 1920 px.
- **Fallback.** Keep navigation and the title above the opening. Native input and the startup deadline lead straight to the static frame. Enable the opening when approved art is registered, then repeat the crop and performance measurements.

[Opening study and captures](lab/hero-opening.md)

### Phase 3 · About photograph

- **Photo seam.** Reveal a narrow right edge with a 7 px vertical shift on desktop and 5 px on mobile. Keep the caption anchored to the original frame. The static and whole-photo-offset variants are in the contact sheet.
- **Reading and fallback.** Keep the introduction ahead of the figure in source order. The photograph remains a single accessible image and the final composition is available with reduced motion or JavaScript disabled.
- **Approved hero.** The public homepage now uses the repository lockup and matching transparent portrait for the still and opening. The organizer approved this artwork after the repository-asset comparison.

[About study and captures](lab/about.md)

### Phase 4 · Speakers

- **Lineup.** Keep the ruled desktop index. On mobile, place the active speaker’s details immediately below their name and role. Preserve the complete list and details in the HTML for JavaScript-off visitors.
- **Selection.** Keep focus on the control, use shareable fragment URLs, and reserve the image frame while a portrait loads. The portrait strip plays after an explicit selection and settles back into the full image.
- **Interim copy.** The public About introduction and speaker announcement message use the organizer’s temporary copy direction. Individual speaker entries and the About photograph require approved material.

[Speaker study and verification](lab/speakers.md)

### Phase 5 · Journey

- **Navigation.** Use a ruled year index beside the selected edition on desktop. On mobile, show the selected content below its year and preserve the tapped row’s position.
- **Gallery.** A short wipe reveals artwork only after explicit selection. Keep captions, links, and Previous/Next controls steady. Enable gallery controls when an edition has several figures.
- **Archive data.** Publish the six verified year/theme pairs as text. Use the original 2023 edition spelling and the January 2026 date for Genesis. Approved historical media remains pending.

[Journey study and verification](lab/journey.md)

### Phase 6 · Team, Store, booking, and contact

- **Routes.** Use the existing Team, Store, and Tickets URL names and a shared static shell. On phones, give the link row the full masthead width.
- **Publication states.** The page templates render verified credit, product, map, and booking content from the typed source. The interim pages display short status messages. The open booking action uses a native link in the hero and final event section.
- **Contact.** Use the organizational outreach mailbox and public profiles. Add current event and license details once approved.

[Route review and captures](lab/routes.md)

### Phase 7 · Release review

- **Keyboard.** Put Skip to content first in tab order. A native fragment takes focus to the main landmark with or without JavaScript.
- **Performance.** Preserve the exact portrait crop and alpha with lighter files. Request the opening renderer only when WebGL reports a suitable context and the startup deadline still leaves time. The mobile Lighthouse performance score rose from 63 to 96 in the local audit.

[Release QA and launch inputs](qa/release.md)
