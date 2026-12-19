# Tickets route critique

The retained Past Speakers layout reaches Tickets through the header, Journey, and footer navigation. The Merch footer still has its ticket bar.

## Visual review

The first captures led to five changes.

1. The bright pending action pulled attention away from the title. The pending bar now uses a dark plate, with the red action fill reserved for open booking.
2. The pass looked small beside the title. The desktop pass is taller and maintains the 5:7 ratio.
3. The original crop highlights overpowered the pass’s mono fields. The duotone mapping now rolls those highlights off earlier.
4. The barcode read like a narrow ruled border. Fewer, taller bars give the serial its own legible band.
5. The new hairline frame looked unrelated to the lock. Registration corners give the overlay a visible destination. The persistent WebGL layer waits for the Tickets field to paint before becoming visible.

The pass uses the existing hero source portrait, `public/hero/ravi_portrait.webp`, because the specified `public/hero/subject.png` is absent. The pass renders a static, pixel-resolved 2D crop. The Attention Field stays in the shared canvas.

## Desktop and mobile captures

[Desktop at rest](tickets/desktop.jpg) · [Mobile at rest](tickets/mobile.jpg) · [Desktop lock-on](tickets/lock-on-1440.jpg) · [Mobile lock-on](tickets/lock-on-390.jpg)

## Acceptance checks

- [x] Footer and header activations use the clicked point and the keyboard control’s centre. A second activation is ignored, scroll resets and unlocks, and Back and Forward remain available. The desktop and mobile sequences cover the original page, the lock, the staged reveal and the settled frame.
- [x] Checked 19 desktop and 24 mobile pre-reveal CDP frames across cold, warm and reload runs. The observed first-paint-to-interactive times were 1,536 / 1,455 / 1,477 ms on desktop and 1,591 / 1,570 / 1,562 ms on mobile. [Desktop timing](tickets/direct-1440.json) · [Mobile timing](tickets/direct-390.json)
- [x] Observer proximity, mobile tap and expiry, keyboard focus, reduced motion, and all status previews with and without a tier fixture passed their dedicated runs. The outbound preview verified the validation stamp, empty referrer, and null opener.
- [x] The production booking state stays pending even when given preview query parameters. No pending source markers or fixture data appear in the production route HTML or app client chunks. Turbopack’s generated server runtime separately contains its own source comments.
- [x] Counts returned to the measured baseline for each of five round trips, with the same persistent canvas and one Lenis instance throughout. [Resource samples](tickets/resources.json)
- [ ] The zero-long-task target remains open. The final isolated SwiftShader run recorded three React work tasks at 73, 107 and 129 ms. The preceding runs recorded separate tasks during the cover, Journey’s idle uploads and portrait conversion. The viewport-only mask, shorter history reveal, delayed uploads and palette lookup addressed those paths. [Frame attribution](tickets/slow-frames.json)

| Resource | Home | Tickets |
| --- | ---: | ---: |
| ScrollTrigger instances | 10 | 1 |
| Canvas elements | 13 | 5 |
| Shared WebGL textures | 5 | 1 |
| Shared WebGL buffers | 12 | 1 |
| Shared WebGL vertex arrays | 4 | 1 |
| Lenis instances | 1 | 1 |

## Repository verification

The full verification run reported 88 passed, 69 skipped and two failures. Merch’s resource check passed on rerun after waiting for its temporary image-reveal canvas to settle. The focused production Tickets and Journey run passed its ten functional and capture checks, with the long-task threshold still open. Both development preview runs passed. The final production build and both viewport layout rechecks passed.
