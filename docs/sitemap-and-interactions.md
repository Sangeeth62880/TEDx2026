# TEDxCUSAT reference sitemap and interactions

Playwright observation of the live site on 2 December 2026. I checked the homepage in Chromium at 1440, 1920, and 390 pixels wide, using touch emulation at 390 pixels. I also checked the three linked pages and repeated the desktop homepage probe with reduced motion. The descriptions use functional labels and summarize the page in original words. [Live homepage](https://tedxcusat.in/)

## Homepage, in scroll order

| Section | Structure and behavior |
| --- | --- |
| Hero | A viewport-height event introduction with oversized theme type, layered portrait artwork, event timing, and a booking link. A full-screen branded intro briefly covers the page before the hero appears. |
| About · `#about` | Event context shares the panel with an automatically moving strip of event photography. The strip loops horizontally and continued moving during the desktop hover check. |
| Countdown | A standalone panel with a large countdown treatment, supporting artwork, and a continuous text ticker. The heading and illustrations enter in stages as the panel comes into view. |
| Recent speakers · `#speakers` | The 2025 archive opens with a section title and ticker, then a portrait carousel with back and next buttons and one indicator per speaker. The desktop view shows multiple portraits, while the mobile carousel centers on one. Tapping the centered portrait on mobile flips the card to its biography. |
| Earlier speakers | The 2024 archive has a tall section with a sticky, full-viewport introduction that transitions into a paginated speaker grid. Arrow controls advance the page and the indicators show the active page. |
| Journey · `#journey` | A carousel of earlier editions combines a title, description, and edition artwork. Arrows and indicators change the active edition. A large eye motif and rotating type decorate the section. |
| Contact and footer · `#contact` | Contact and venue information, phone links, a map embed, and social links. Desktop scroll entry brings in the contact cards and map area in stages. |

## Navigation and linked pages

The desktop bar contains the site mark and, in order, Store, About, Speakers, Journey, Team, and Book Now. It enters from above the viewport as the intro gives way to the page, then stays fixed at the top. The hero repeats the booking link.

At 390 pixels, the bar collapses to the site mark and a hamburger control. The expanded menu lists Store, About, Speakers, Contact, Team, and Book Now in that order, followed by social links. Tapping Contact closes the menu and lands at the footer.

The section links update the homepage hash and land at the corresponding panel. Store, Team, and Book Now use separate routes.

| Navigation item | Path | Observed destination |
| --- | --- | --- |
| Store | `/merch` | Merchandise index with product cards and detail controls. [Store](https://tedxcusat.in/merch) |
| Team | `/team` | Team directory with core and tech group switches and a control to return home. [Team](https://tedxcusat.in/team) |
| Book Now | `/tickets` | Ticket options followed by partner information and expandable FAQ controls. [Tickets](https://tedxcusat.in/tickets) |

## Scroll and motion

- The window scrolls vertically with proximity snapping to panel starts. Wheel scrolling can rest between panels. When it stops near a panel boundary, the browser settles to that boundary. The older speaker introduction stays in view for part of its taller section while page scroll continues.
- The hero and section entrances use transforms and reveals. The About gallery, both text tickers, and the Journey rings run as independent loops. The countdown artwork also floats, and the Journey carousel and footer use their own reveal transitions.
- The live site still ran the gallery track, tickers, and Journey ring rotations under Chromium's reduced-motion emulation. These are observations of the reference behavior. The ANOMALY implementation follows the reduced-motion and skip requirements in [PLAN.md](PLAN.md).

## Compatibility check · 3 December 2026

Playwright HTTP requests returned 200 for `/`, `/team`, `/merch`, and `/tickets`. With automatic redirects disabled, the trailing-slash forms of all three named routes returned 308 to their slashless equivalents. Retain the existing homepage fragment IDs when the corresponding content becomes available.

The legacy footer includes telephone links, a venue map embed, and external Facebook, Instagram, and X profiles. Those destinations describe the previous edition. Current contact, booking, map, and store destinations require editorial confirmation. The attachment supplied for this phase contained the written brief only, so the visual baseline uses the running pinned prototype.
