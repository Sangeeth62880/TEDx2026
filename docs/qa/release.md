# Phase 7 · Release QA

The checks ran against the local production build of the ANOMALY site. The release candidate includes the approved hero, interim About and lineup copy, six verified historical editions, and static Team, Store, and Tickets pages.

## Changes from the review

- Added a visible-on-focus **Skip to content** link. It is the first tab stop on all four routes and moves keyboard focus to the main content.
- Preserved the portrait dimensions and alpha crop while compressing color. The portrait fell from 224,088 to 37,358 bytes and the lockup from 50,588 to 16,210 bytes. The initial document prioritizes the portrait request.
- Request a WebGL context without a major performance caveat before allocating particle targets. The existing deadline still releases the static portrait if preparation runs late.
- Reused the approved lockup as the site icon, replacing the browser’s failed default favicon request.

[Matched homepage captures](homepage-comparison.jpg) · [First-tab comparison](keyboard-comparison.jpg) · [Active opening spot check](shots/390-opening-playing.jpg)

## Performance

| Mobile Lighthouse metric | Before | After |
| --- | ---: | ---: |
| Performance | 63 | 96 |
| Accessibility | 100 | 100 |
| First contentful paint | 0.82 s | 0.78 s |
| Largest contentful paint | 3.56 s | 1.98 s |
| Total blocking time | 1,646 ms | 215 ms |
| Cumulative layout shift | 0 | 0 |

These are single navigation runs on Lighthouse 13.7.0 and Chrome 158 over loopback, with simulated mobile throttling at 412 × 823 CSS px. The Lighthouse profile used a 150 ms RTT, 1,638.4 kbps throughput, and 4× simulated CPU slowdown. The baseline’s longest task was attributed to the particle renderer chunk. Under the same profile, the final build’s `#top` URL bypassed the opening and scored 100 for performance and accessibility, with 1.60 s LCP and 29 ms total blocking time. [Lighthouse scoring](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring) · [Throttling method](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)

A separate Playwright Chromium run at 390 × 844 CSS px measured the first visit and reduced-motion variant directly. Emulated 4G used 150 ms latency, 1.64 Mbps download, 0.77 Mbps upload, and 4× CPU slowdown via CDP.

| Lab navigation | Opening | FCP | LCP | About tap to fragment |
| --- | --- | ---: | ---: | ---: |
| Local first visit | Played for 1.79 s | 0.19 s | 1.98 s | 167 ms |
| Local reduced motion | Static | 0.02 s | 0.05 s | 56 ms |
| Emulated 4G first visit | Static fallback | 0.58 s | 1.32 s | 156 ms |
| Emulated 4G reduced motion | Static | 0.56 s | 1.31 s | 161 ms |

CLS was zero in those four runs. In the local active run, the median and 95th percentile animation frame interval were both about 16.7 ms. The slower first visit reached the static portrait in 1.32 s and took the About tap in 156 ms. The tap measurement includes Playwright overhead and describes the route interaction, while the Lighthouse and frame measures describe the lab. Physical iOS, a mid-range phone’s frame rate, and field LCP, INP, and CLS are still unverified.

## Browser and accessibility coverage

| Engine | Version | Coverage |
| --- | --- | --- |
| Chromium | 159.0.8154.6 | 320 px overflow check, 390/1440/1920 px screenshots, keyboard and touch, history, direct fragments, routes, and JavaScript-off reading |
| Firefox | 159.0 | 320/390/1440/1920 px, keyboard, history, direct fragments, routes, and JavaScript-off reading |
| WebKit | 26.0 | 320/390/1440/1920 px, keyboard and touch, history, direct fragments, routes, and JavaScript-off reading |

The bundled WebKit 27.2 process crashed at startup on this host. WebKit 26.0 completed the matrix using Safari’s Option-Tab link-navigation shortcut. [Safari keyboard shortcuts](https://support.apple.com/guide/safari/keyboard-shortcuts-and-gestures-cpsh003/mac)

Axe reported zero violations on the homepage, Team, Store, and Tickets in Chromium at 390 px. The checks included accessible link and image names, contrast, heading hierarchy, and landmarks. Manual checks covered visible keyboard focus, Skip to content, original section links, Back, native scrolling, and reduced motion. The opening completed on a first visit in Chromium and passed touch Skip, scroll cancellation, repeat visits, slow portrait delivery, and simulated WebGL failure. The production build and all three repository screenshot checks passed.

## Release inputs

- Confirm the current event date, time zone, venue, booking state, and real checkout URL before opening sales.
- Supply the final About copy and archival photograph, announced speaker and team data, and approved archive media.
- Confirm current merchandise information and purchase links or the official store destination.
- Approve the remaining footer license wording and venue map link.

The public production output contains no lab routes, fixtures, test checkout links, or unconfirmed event metadata. The [launch content checklist](../CONTENT.md) tracks those inputs by section.
