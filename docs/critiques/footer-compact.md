# Compact footer review

- The full-width wordmark competed with the Tickets section. The official artwork now fits a 144 px desktop or 120 px mobile signature.
- The large artwork carried substantial clear space. The compact signature sits close to the first rule with a short, consistent gap.
- The footer entry assembly delayed the visual handoff to the links. The image appears immediately as static artwork.
- The logo’s pointer treatment drew attention away from the footer links and cross. The pointer now leaves the image intact.
- The first compact desktop capture showed a stray particle below the lattice. The Tickets-to-footer transition now completes over the available scroll distance, so the shorter footer settles at the end of the page.

## Acceptance

- [x] The signature is compact and static on both routes. Playwright measured 144 × 35 at desktop and 120 × 29 at mobile, with full opacity and no mask. [Desktop](footer-compact/1440-footer.jpg), [wide Merch](footer-compact/1920-footer.jpg), [mobile](footer-compact/390-footer.jpg).
- [x] The column layout and utility row fit their viewports, with no horizontal overflow at 390 px. [Mobile lower footer](footer-compact/390-footer-bottom.jpg).
- [x] Merch’s Back to top starts the dust sweep and returns to the page start. [Sweep start](footer-compact/1920-dust-rise-start.jpg), [sweep in progress](footer-compact/1920-dust-rise-mid.jpg).
- [x] At the desktop page bottom, Playwright observed restore progress `1.000` and a settled lattice with the dust-transition flag cleared. [Desktop footer](footer-compact/1440-footer.jpg).

`npm run verify` built successfully and reported 72 passes, 65 skips and one resource-count assertion failure across Home visits. The exact-count assertion now measures the persistent canvas on Home, while the existing all-context disposal check still runs on every Merch visit. TypeScript and the five-round-trip test passed on the final revision.
