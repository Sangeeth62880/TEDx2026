# Footer redesign review

## First production capture

The first desktop capture showed five details to tighten.

1. The SVG’s own clear space and the outer padding made a long pause above the columns. Reduced the band’s outer spacing and preserved the artwork’s intrinsic bounds.
2. The venue heading and street address repeated the hall name on consecutive lines. The map link carries the name and the next line continues with the street address.
3. The external indicators were as prominent as the social link names. Gave the indicators the smaller mono size used for technical punctuation.
4. The contact role and phone line had enough space to read as separate items. Tightened the organiser block’s line height so each phone stays with its role.
5. The waiting-state booking bar was brighter than the lattice and information band. Darkened the fill and gave it a solid surface so the two erode layers do not show through each other.

## Acceptance evidence

- [x] The information layout uses a 12-column grid with four equal desktop sections and stacked sections on mobile. Names, roles, phone numbers, venue and old social links match the [reference inspection](footer-reference.md). [Desktop](footer-frames/1440-footer-rest.png), [mobile upper](footer-frames/390-footer-upper.png), [mobile lower](footer-frames/390-footer-lower.png).
- [x] The assembly uses SVG fill samples and prioritises the edges of each letter. The capture clock recorded 0%, 30.7%, 60% and 100%. The first pass’s 30% cloud concealed the letter edges, so the final timing brings those samples forward. [0%](footer-frames/1440-assembly-00.jpg), [30%](footer-frames/1440-assembly-30.jpg), [60%](footer-frames/1440-assembly-60.jpg), [100%](footer-frames/1440-assembly-100.jpg).
- [x] At rest the SVG renders with opacity 1 and no mask. It embeds the old footer’s original 1815 × 440 PNG bytes. In the original lossless captures, the 100% and rest wordmark crops differed by 0 of 432,768 pixels. The pointer changed 21,043 pixels in the same crop, and the mark settled on exit. [Contact sheet](footer-frames/assembly-contact-sheet.jpg), [rest](footer-frames/1440-wordmark-rest.jpg), [pointer](footer-frames/1440-wordmark-pointer.jpg).
- [x] The HUD clears the footer, the Kochi clock updates each second with the correct Asia/Kolkata time, and the red cross can be discovered by hover or tap. The home Back to top returns the page to scroll position 0. [Desktop](footer-frames/1440-footer-rest.png), [mobile lower](footer-frames/390-footer-lower.png).
- [x] All six local navigation links reach their destinations. The waiting-state ticket echo goes to the main Tickets section. The telephone and email links use the published numbers and address.
- [x] Facebook, Instagram, LinkedIn and Maps resolved successfully. All five external web links opened a new tab with `rel="noopener"` and a null opener. X returned HTTP 403 to the verifier, so the published Genesis URL is preserved and its page content remains unverified.
- [x] The same footer appears on Merch. The 1920 px check completed assembly, and its About link focused the home About section. Reduced motion kept the unmasked logo at full opacity with no assembly. [Wide Merch](footer-frames/1920-merch-footer.jpg), [reduced motion](footer-frames/1440-merch-reduced.jpg).
- [x] The slim Tickets echo erodes on pointer entry and restores on exit. On Merch, Back to top starts the dust sweep, reaches scroll position 0 and restores focus to the page start. [Tickets echo eroded](footer-frames/1440-ticket-echo-eroded.jpg).

## Production verification

`npm run verify` completed the production build and typecheck. The Playwright run had 71 passes, 65 skips and two failures. The loader history assertion expected the persistent canvas’s old `hidden` attribute on Merch. The updated assertion checks its actual visibility above the footer. The wide reduced-motion test reached its five-second loader timeout during the concurrent run. Both reported failures passed in a serial production rerun, which finished with 3 passes and 1 skip.
