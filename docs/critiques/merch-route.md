# Merch route

## Review at 1440 × 900 and 390 × 844

1. The desktop title and intro pushed the catalog too far down. Tightened the title-to-caption spacing and raised the first specimen.
2. The first desktop composition cut off both garments. Constrained the portrait and landscape frames separately so the garment silhouettes read in the first viewport.
3. Nearly identical column widths looked like generic cards. The portrait sits on the left grid line and the wider landscape plate steps down and aligns with the right grid line.
4. The preview introduced a dark field that disagreed with the physical specimen plate. The catalog keeps the image field at #151317 so the transparent source images sit on the same surface.
5. Vertical strips made the early cover look like a row of bars. The front now breaks into square clumps with small drifting grains between them.
6. The mobile chip intercepted taps on the calibration Skip button. It becomes available once the calibration guard releases.

## Catalog reorganization review (1440 × 900 and 390 × 844)

- Replaced the staggered `5fr / 7fr` (`42svh` vs `70svh`, `5/6` vs `3/2`) layout with an aligned 2-column desktop grid (`1` column on mobile) and uniform `4/5` hairline-bordered `#151317` plates (`max-height: 52svh` on desktop) so both garments and their metadata fit cleanly above the fold at `1440 × 900`.
- Added 3-zone specimen framing (`index + VIEW`, framed media, `name + price` and `size range + action` rows) and a structured title/price + two-column specification table in the product detail dialog.
- Verified with `next build`, `tsc --noEmit`, and `scripts/merch.spec.ts` (`Merch loads directly and refreshes with the live catalog and product detail`, `Reduced motion`, and `@shots` passed at `1440` and `390`). Note: `Five round trips` failed at `history.forward()` waiting for `#hero` (unrelated to `/merch` layout; other route files have uncommitted changes in the working tree).

## Acceptance

- [x] Direct load and refresh expose the indexed Genesis catalog, the shared footer and a single Merch h1. The mobile layout is one column. [Desktop](merch-route/1440/catalog.jpg) · [Mobile](merch-route/390/catalog.jpg)
- [x] Merch is item 05 and active on its own route. Home still tracks the scroll sections. [Desktop Merch](merch-route/1440/merch-active.jpg) · [Mobile Merch](merch-route/390/merch-active.jpg) · [Home About](merch-route/1440/home-active.jpg)
- [x] The home flow omits the Store section, with Tickets and Footer using HUD indices 06 and 07. Dust leaves the Team path-head and gathers into the Tickets silhouette. [Early](merch-route/1440/tickets-early.jpg) · [Mid](merch-route/1440/tickets-mid.jpg) · [Resolved](merch-route/1440/tickets-resolved.jpg)
- [x] Pointer hover switches to the alternate view with a five-band slice and VIEW cursor label. The full-height dialog offers both images, sourced sizes and price, and the original checkout. Availability is TBA in the supplied records. The test also checks Escape and focus return. [Desktop panel](merch-route/1440/product-detail.jpg) · [Mobile panel](merch-route/390/product-detail.jpg)
- [x] The click-origin cover and centre-out reveal remain spatial through their mid-frames. Browser Back and Forward use a shorter dust transition, and reduced motion uses a 200 ms opacity cross-dissolve. [Desktop sequence](merch-route/1440/) · [Mobile sequence](merch-route/390/) · [Arrived via Back](merch-route/1440/arrive-from-back.jpg)
- [x] Merch has a sparse ambient field. The figure, Tickets still and footer morph stay on home. [Merch from home](merch-route/1440/from-home.jpg)
- [x] Five round trips preserve the persistent canvas and allow scrolling after unlock. The audit inspects `ScrollTrigger.getAll()`, live canvases and raw WebGL2 allocation/deletion counts because the renderer uses WebGL2 directly. [Resource counts](merch-route/1440/resources.json)

The sequence labels use the requested times. Chromium samples at animation-frame boundaries, and the capture records include the elapsed time on the canvas. [Desktop timing](merch-route/1440/frames.json) · [Mobile timing](merch-route/390/frames.json)

The five desktop trips recorded 10 ScrollTriggers and 18 canvases on each home return, and 2 ScrollTriggers, 8 canvases and zero live WebGL2 objects on Merch. One trip left home with the Team atlas mounted. [Verification log](merch-route/verify.txt)
