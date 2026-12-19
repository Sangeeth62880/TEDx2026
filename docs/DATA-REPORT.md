# TEDxCUSAT archive data report

Playwright scrolled the organiser’s Genesis site to load its images and captured the rendered HTML after network idle. The crawl covered the home, About, Speakers, Journey, Contact, Team, Store and Tickets views. It opened the Journey entries, both Team tabs, both Speakers carousels, both product galleries and size charts, and the purchase destinations. The old site exposed its gallery inline on the home page.

The organiser pages, MakeMyPass and the Google Maps embed responded with HTTP 200. The linked Facebook and Instagram pages loaded. X returned HTTP 403 for the linked profile. The organiser’s footer confirms the X link, and the crawl obtained no profile content from X. [Source snapshots](source-snapshot/) · [Old home](https://tedxcusat.in/)

## Counts

| Year | Edition as displayed | Edition photos | Speakers attributed to the edition | Speaker portraits |
| --- | --- | ---: | ---: | ---: |
| 2019 | UN-QUINTESSENTIAL | 1 | 2 | 0 |
| 2021 | PAUSE. RESET. RESTART. | 1 | 0 | 0 |
| 2022 | TRANSCENDENCE: Beyond All Bounds | 1 | 0 | 0 |
| 2023 | DIVERGENCE: Reframing Radical | 1 | 0 | 0 |
| 2024 | Kaleidoscope: Alchemy of Voices | 4 | 6 | 6 |
| 2026 | Genesis: From Concept to Impact | 0 | 6 | 6 |
| **Total** | **6 editions** | **8** | **14** | **12** |

- **Team** has 28 distinct members with 28 photos. The old site lists 19 Core Team entries and 10 Tech Team entries. Abdul Rayif appears in both tabs with the same name, role and photo. Both memberships are recorded on his record. [Core Team](source-snapshot/tedxcusat-in-team.html) · [Tech Team](source-snapshot/team-tech.html)
- **Merch** has two products and four product images. Genesis Tee is ₹369 and Genesis Hoodie is ₹749. Both offered XS, S, M, L, XL, 2XL and 3XL and presented an on-site order form after size selection. The flow asks the buyer to pay via UPI and submit transaction details and an upload. The crawl opened both forms without filling or submitting them. The page exposes its order form, and current stock and order fulfilment are unverified. [Store](source-snapshot/tedxcusat-in-merch.html) · [Tee checkout](source-snapshot/merch-1-purchase.html) · [Hoodie checkout](source-snapshot/merch-2-purchase.html)
- **Contacts and links** include two published organiser phone contacts, three social destinations, the venue address and map, the parking line, and six desktop navigation links. The footer has a contact column and a venue column, followed by the copyright and social row. Its copyright reads `©TEDxCUSAT’25`. The live site footer includes the licence line specified by the ANOMALY design plan. [Old footer](source-snapshot/contact.html) · [Design plan](PLAN.md)
- **Partners** include INFOPARK, CakePots and MakeMyPass. Their names and original logo URLs are stored as provenance. The live page has no partners section. [Tickets](source-snapshot/tedxcusat-in-tickets.html)
- **Media** totals 55 copied originals represented by 330 local AVIF and WebP renditions at 640, 1280 and 2000 pixels wide. Every image record includes the source page, original asset URL, orientation-corrected source dimensions, 24 px WebP preview, dominant colour and alt text. Some source portraits are smaller than the requested output widths. Team effects change the presentation in the app while the local files preserve the source colours.

## Attribution and skipped items

- The linked ticket vendor confirms the event took place on **Saturday, January 31, 2026**, gives its time and Athulya Hall address, and explicitly identifies the theme. Its page supplies the Genesis description verbatim. The old Journey covers 2019 through 2024. The live Journey derives dead frames for 2020 and 2025, followed by Genesis in 2026 and ANOMALY in TBA. [Journey snapshots](source-snapshot/journey-5.html) · [Genesis ticket page](source-snapshot/ticket-vendor.html)
- The source writes **DIVERGENCE: Reframing Radical** in the singular and gives the observed **UN-QUINTESSENTIAL** description. The archive uses the source wording. [2023 Journey](source-snapshot/journey-4.html) · [2019 Journey](source-snapshot/journey-1.html)
- The home gallery repeats seven asset URLs. One is the 2024 Journey image, and `photo2.jpeg`, `photo4.jpeg` and `photo5.jpeg` show the Kaleidoscope title on the stage screen. These three were attributed to 2024 using that visible evidence. The remaining three are stored under `/archive/unassigned/` pending attribution. [Home gallery](source-snapshot/home.html) · [2024 Journey](source-snapshot/journey-5.html)
- The old home lists six profiles under **Voices of ’25**. A Genesis organizer’s first-person recap identifies the same six speakers and dates the event to January 31, 2026. The Past speakers section uses the Genesis name and calendar date. Portrait paths retain their original ingest location. [Old speaker roster](https://tedxcusat.in/#speakers) · [Organizer recap](https://in.linkedin.com/in/aashiya-r-558371314)
- Skipped old decorative artwork and UI images, including the Genesis hero head, eye, hands, planets, textures, icon and brand files, the partner logos and banners, and ticket/payment QR artifacts. No retained photo was identified as stock. Saved one copy per unique photo and one Team record for Abdul Rayif. The raw snapshots preserve the page references for skipped media. [Home](source-snapshot/home.html) · [Tickets](source-snapshot/tedxcusat-in-tickets.html) · [Store checkout](source-snapshot/merch-1-purchase.html)

## Outstanding fields

- **ANOMALY** has the January 10, 2027 date in the content file. The year label, time, venue, ticket URL and status are pending. ANOMALY has no confirmed speakers in the content file and the home page shows an announcement status. The venue and ticket provider above apply to Genesis.
- **Editions** 2019 and 2021 have no separately published theme line beyond their titles. 2019, 2021, 2022, 2023 and 2024 have no date or venue in the source Journey entries. Genesis has no attributed event photos. The old site did not give event times for the five earlier editions.
- **Speakers** have no separately labelled organisation or talk title in the captured records. The two 2019 names are mentioned in the Journey paragraph without displayed roles, bios or portraits. No speaker records were found for 2021, 2022 or 2023.
- **Team** has no individual year or batch metadata in either tab.
- **Merch** has `availability` set to `TODO:` for both products. The historical purchase flow appears on the organiser’s own storefront.
- **Contact and footer** have `contact.email` and `footer.licence` set to `TODO:` in the archive records. The old site exposes no email address, LinkedIn link or licence line in its captured footer.

## Confirmation requested

Which editions should `photo3.jpeg`, `photo7.jpeg` and `photo8.jpeg` be filed under? Are the historic merch listings still accepting orders?
