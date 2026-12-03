# Phase 5 · Journey archive

The public index runs in chronological order. On desktop, the selected edition occupies the opening to the right of the year rules. On mobile, its content follows the year immediately. The focus indicator stays on the selected control, and browsers can open a specific edition by fragment. With JavaScript off, the archive remains a readable list with all available media and links.

## Edition evidence

| Year and theme | Sources |
| --- | --- |
| 2019 · Un-Quintessential | [Legacy Journey](https://tedxcusat.in/#journey) · [CUSAT budget activity record](https://finance.cusat.ac.in/uploads/MISC_67_Budget%202020-21.pdf#page=20) |
| 2021 · Pause. Reset. Restart. | [Legacy Journey](https://tedxcusat.in/#journey), second carousel item, inspected in Playwright |
| 2022 · Transcendence: Beyond All Bounds | [2022 edition site](https://2022.tedxcusat.in/) |
| 2023 · Divergence: Reframing Radicals | [2023 edition site](https://2023.tedxcusat.in/). Its plural spelling is used in the archive. |
| 2024 · Kaleidoscope: Alchemy of Voices | [Legacy Journey](https://tedxcusat.in/#journey) · [Infopark recap](https://infopark.in/news/infopark-20-tedx-is-here) |
| 2026 · Genesis: From Concept to Impact | [Genesis site](https://tedx-cusat-2025.vercel.app/) · [Genesis team retrospective](https://www.linkedin.com/posts/swathi-k-5ab16b296_grateful-to-have-been-part-of-tedxcusat-6th-activity-7426290104710668288-kVz9) |

The Genesis microsite uses 2025 in some labels and in its deployment name. The edition date is 31 January 2026. The new ANOMALY event date remains a separate content input. Archived descriptions are original summaries.

## Design and verification

| Treatment | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| First pass with panel motion | 4 | 4 | 4 | 5 | 5 |
| Artwork-only reveal with still text and controls | 5 | 5 | 5 | 5 | 5 |
| Instant fallback | 5 | 4 | 5 | 5 | 5 |

The first pass animated the entire panel. The refined version wipes in the artwork and leaves its caption, controls, and archive link steady. When there are multiple images, Previous and Next cycle through the gallery with a visible and announced position. The frame keeps the same size when the image changes. A single image uses a figure with no gallery controls. Editions with no image preserve the date, heading, and available copy or link.

[Comparison across editions](journey/contact-sheet.jpg) · [Keyboard focus](journey/1440-focus.jpg) · [Gallery second image](journey/1440-gallery-next.jpg) · [Mobile edition selection](journey/390-2022.jpg)

Checked 390, 1440, and 1920 CSS pixels in Chromium. The temporary lab used geometric posters to verify keyboard and touch entry selection, browser Back, deep links, rapid selection, fixed gallery frame, reduced motion, and JavaScript-off reading. The shared selection hook was also checked against the Phase 4 Speakers fixture. The public archive contains verified text and links. Approved archival artwork and captions can be added later.
