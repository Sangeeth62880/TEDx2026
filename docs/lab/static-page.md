# Phase 1 · Static composition study

The study compared how the title, booking action, archival image, speaker name, and edition controls read along the same page. The lab used neutral geometry and marked samples for the pending artwork, name, role, venue, and edition themes. The typographic stress test used a wrapping name sample. Actual glyph coverage depends on the approved lineup.

## References

- Anna Kurilets uses one accent across type and interaction. Here the accent belongs to the ticket link and small changes in alignment. [Framer portfolio write-up](https://www.framer.com/community/gallery/anna-kurilets/)
- Daniel Destefanis puts a shader next to a clear project index. The lineup should remain readable as a list while its portrait gets the visual emphasis. [Daniel Destefanis](https://www.danield.design/)
- Ravi Klaassens’s portrait direction is a reference for lighting, depth, and the silhouette edge. The study tests how much room that subject will need. [Ravi Klaassens](https://www.raviklaassens.com/)
- Archivo has the width to carry the opening word as a single large shape. [Archivo specimen](https://fonts.google.com/specimen/Archivo)
- Instrument Sans keeps the labels and captions related to the title while staying compact at small sizes. [Instrument Sans specimen](https://fonts.google.com/specimen/Instrument+Sans)
- Bricolage Grotesque was tested as a more compact title with a softer outline. [Bricolage Grotesque specimen](https://fonts.google.com/specimen/Bricolage+Grotesque)

## Comparison

Scores from 1–5, with 5 favorable. Action clarity includes visible focus and the location of the touch target. Cost is comparative build and rendering cost for the static studies.

| Variant | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost | Minimal | Motion restraint | Distinctiveness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A · Expanded Archivo, solid ticket, photo seam, ruled speaker and edition indexes | 5 | 5 | 5 | 4 | 4 | 4 | 5 | 5 |
| B · Instrument only, text ticket, crop offset, portrait caption, contact sheet | 3 | 3 | 3 | 3 | 5 | 4 | 5 | 3 |
| C · Bricolage, ruled ticket, clean photo, inline speaker and edition rows | 4 | 3 | 3 | 4 | 4 | 4 | 5 | 3 |

A gives the title enough weight beside the figure and makes booking easy to spot. Its seam gives the About image a reason to share the same grid. B’s full-width photo makes the sample speaker’s name depend on the crop. Its two archive columns also compress the captions on mobile. C’s inline year treatment preserves locality on a phone and carries forward there.

## Refinement

Reduce the headline slightly and move the image’s left edge right so the overlap leaves the face and letters distinct. At 390 pixels, give the hero one booking link, lead the speaker block with the name, and place the expanded edition immediately after its year. Playwright verified the keyboard focus on the booking link, the desktop archive deep link, and the mobile year disclosure. The refined disclosure is a lab interaction. The production archive starts from server-rendered content, with selection scheduled for Phase 5.

- [Candidate contact sheet](contact-sheet.jpg)
- [Before and after](refinement.jpg)
- [Refined desktop](shots/refined-1440.jpg) · [Wide](shots/refined-1920.jpg) · [Mobile](shots/refined-390.jpg)
- [Keyboard focus](shots/refined-focus-1440.jpg) · [Hover](shots/refined-hover-1440.jpg) · [Touch selection](shots/refined-touch-390.jpg) · [Second edition on desktop](shots/refined-journey-1440.jpg)

Archivo Expanded (125%, weight 850) and Instrument Sans (400–700) use local Latin WOFF2 subsets with SIL OFL 1.1 licenses. Review scripts and diacritics once approved names and copy arrive. The public hero uses the approved event theme and a single fine red displacement in the grid. The portrait and unpublished sections are conditional on approved content. The geometric studies and sample records appear in the review captures.

## Public entry point

The three-width review confirms the title fits inside the rules at 390, 1440, and 1920 pixels. The displaced red rule stays visible without crossing the title. The production build includes the static heading and local fonts. [Public screenshot comparison](public-review.jpg)
