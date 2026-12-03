# Archive and official content review

Reviewed the production site at 1440 × 900 and 390 × 844. Captures use Chromium with the project’s SwiftShader flags.

## Corrections from the first review

1. The three narrow photos on the 2024 frame cut across the stage lettering and reduced the impact of each photo. The frame now shows its primary image at full width. The contact sheet keeps all four sourced photos. [2024 frame](data/1440/journey-2024.jpg) · [Contact sheet](data/1440/contact-sheet.jpg)
2. The Genesis frame read as a missing tile because the media area held only TBA. It now carries the date exactly as the vendor displays it above the muted unassigned-photo label. [Genesis frame](data/1440/journey-genesis.jpg)
3. The mobile T3 slices obscured the ANOMALY year and Tickets link while that frame was still being read. The terminal plate stays legible on phones. [Mobile terminal frame](data/390/journey-anomaly.jpg)
4. The first contact sheet compressed the archived bios into tight columns next to oversized portraits. A wider minimum column and smaller portrait preserve the source text’s reading measure. [Desktop speakers](data/1440/contact-speakers.jpg) · [Mobile speakers](data/390/contact-speakers.jpg)
5. The historic footer’s map link used the iframe endpoint directly. It now uses the visible “Open in Maps” destination from the organiser’s embed. The source embed URL is retained in the record. [Map snapshot](../source-snapshot/map.html) · [Footer](data/1440/footer.jpg)

## Acceptance

- [x] Archived edition, speaker, team, product, contact, footer, nav and partner records cite the captured source. Editions retain the organiser’s spelling and the linked vendor supplies Genesis metadata. [Typed content](../../src/content/content.ts) · [Source snapshots](../source-snapshot/)
- [x] Genesis and ANOMALY have distinct frames. The terminal year is TBA and Journey derives dead frames in 2020 and 2025. Historical speakers appear inside their edition’s contact sheet. [Genesis and ANOMALY](data/1440/journey-genesis.jpg) · [Mobile redacted lineup](data/390/speakers.jpg) · [Browser checks](data/browser-checks.json)
- [x] The 55 copied images have 330 verified responsive renditions and 55 24 px previews. Browser captures confirm local image requests at both widths. The Store sequence captures the initial, dust and settled image states. [Media checks](data/media-checks.json) · [Store](data/1440/store.jpg) · [Dust](data/1440/store-dust.jpg) · [Alternate](data/1440/store-alternate.jpg)
- [x] Mock datasets and their query handling are removed. The built HTML scan found no raw TODO in any generated page. [Built HTML check](data/html-check.txt) · [Verification](data/verify.txt)
- [x] The report contains counts, skipped items, ambiguities and remaining fields. Three uncatalogued photos and six unassigned speaker portraits are stored locally and held out of the UI. [Data report](../DATA-REPORT.md)
